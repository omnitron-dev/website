---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Dokumentacja usług {#services-reference}

Sprawdź poniżej identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanego kodu źródłowego](../reference/api-index.mdx). Role, ograniczenia transportu i włączone moduły określają, jakie wywołania może wykonywać klient. Lokalny administrator oraz zarejestrowany węzeł równorzędny używają różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Sprawdź ponownie tę stronę z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własną, osobno pobraną kopią roboczą kodu źródłowego Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Sprawdzenie odczytuje każdą klasę usługi i jej własne metody `@Public` z demona oraz zaimportowanej usługi stanu Titan, a następnie porównuje je z tabelą. Zobacz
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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, anulowanie subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Odczyty dla roli viewer, zasoby operatora i blokady rozmieszczania (`drainNode`/`resumeNode`), wydania offline administratora |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy podglądają grafy i zgłaszają propozycje pokoi. Administratorzy zarządzają aktywacjami, dostarczeniami i potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza oraz sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi oraz dopuszczenie transferu dla sondy i potwierdzenia węzła równorzędnego. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Zasoby i obserwacje pamięci masowej dla roli viewer, sterowanie kontenerami dla roli operator, dopuszczenie pamięci masowej płaszczyzny sterowania, zastrzeżone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Zasoby dla roli viewer, operacje na pakietach dla roli operator, naprawy, ćwiczenia i przejścia systemowe dla roli admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje swoją zarejestrowaną tożsamość, podpis lub dowód specyficzny dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Odczyty i przeglądy dla roli viewer, uruchamianie/zatrzymywanie dla roli operator, administrator zarządza rejestracjami, lokalnym przeładowaniem bramy, przygotowanymi migracjami wydań, zatwierdzonymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Zasoby dla roli viewer, podgląd testów, logi, budowanie i atestacja dla roli operator, czyszczenie i nadpisania dla roli admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla roli operator, narzędzia o zasięgu tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, zastrzeżona naprawa oraz operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (ingestia) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ----------------------------- | ------ | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszane — zobacz [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia chronioną rolami fasadę metryk oraz importuje usługę stanu Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty dla roli viewer / płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla roli operator / płaszczyzny sterowania; `cleanup` i `evictApp` dla roli admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, które metody diagnostyczne dany demon udostępnia nieuwierzytelnionemu połączeniu. Zgłasza on zaobserwowaną ekspozycję jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa postaci PascalCase `Omnitron<Subsystem>` bez
przyrostka wersji. Wyjątkiem jest `Health@1.0.0` i jego nazwa nie zostanie
zmieniona: ten identyfikator ma własną wersjonowaną formę Netron, zadeklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może go zmienić. Odpytuj go z uwzględnieniem tego
przyrostka.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy `query_interface` zakończy się niepowodzeniem, demon loguje identyfikatory, które posiada.
Ta lista jest **nadzbiorem** tej strony: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie świadczy o usłudze demona, a jej brak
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

Każda podsekcja wymienia metody, które można wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w `src/services/<name>.rpc-service.ts`
oraz w importowanych tam typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów + dostarczanie dla progów zdefiniowanych przez operatora (metryka
przekracza wartość, aplikacja uległa awarii N razy itp.).

| Metoda | Efekt |
| ------ | ----- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Aktualizacja reguły (opcjonalne `expectedRevision` chroni przed równoczesnymi edycjami) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznaczenie jako potwierdzony |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby rzutować stan odczytu dla użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisanie potwierdzeń odczytu skrzynki alertów dla użytkownika (`viewer`+) |
| `getSummary()` | Zagregowane liczniki (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wystawianie tokenów JWT.

| Metoda | Efekt |
| ------ | ----- |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca JWT + identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca roszczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie ważności sesji |
| `signOut({sessionId})` | Zakończenie sesji |
| `getActiveSessions()` | Lista własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają flagę `allowAnonymous` (identyfikator sesji / token stanowi
poświadczenie). `getActiveSessions` oraz `changePassword` są oznaczone jako
`@Public({ auth: true })` — może je wywołać każdy uwierzytelniony klient, działający na
własnej tożsamości (bez ograniczenia do administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, przywracanie, harmonogramowanie.

| Metoda | Efekt |
| ------ | ----- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zrzut `storage-objects` (jawny bucket) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza bazy danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, następne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym sprawdzone kopie o nieznanym statusie |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, gdy nie istnieje |
| `cancelOperation({id, revision})` | Żądanie anulowania dokładnie tej sprawdzonej rewizji operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie własności przez backend; nigdy nie odtwarza efektu ponownie |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisanie decyzji administratora o zezwoleniu na nową kopię zapasową przy zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda mutacja wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
jego ponowne użycie nie wykonuje ponownie kopii zapasowej ani przywracania. Przed
anulowaniem lub uzgodnieniem odczytaj najnowsze potwierdzenie: zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki zakończenie nie zostanie potwierdzone, i nie
cofa zapisów w bazie danych już zastosowanych przez przywracanie. Uzgodnienie obserwuje
zapisany zasób wykonania; nie może wywnioskować sukcesu na podstawie braku procesu ani
ponownie odtworzyć niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
oraz dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania online/offline
oraz wymaganie kompatybilnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodności do starszych rekordów operacji dla poszczególnych aplikacji.

| Metoda | Efekt |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca operację: użyj przepływu wdrażania wydania/stosu |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek mutacją; wybierz poprzednie wydanie przez przepływ pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu artefaktu |
| `listDeployableApps()` | Pusta lista: nie zainstalowano żadnego wykonawcy artefaktów dla poszczególnych aplikacji |

Historyczne etykiety strategii pozostają zapisane jedynie jako odnotowane zlecenia, a nie dowód zrealizowanego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i SSH.

| Metoda | Efekt |
| ------ | ------ |
| `discoverContainers()` | Skanuje lokalny Docker |
| `discoverNodes({hosts})` | Skanuje podane hosty przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez polecenie `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca nad Netron. Aplikacja webowa subskrybuje tu
aktualizacje interfejsu na żywo.

| Metoda | Efekt |
| ------ | ------ |
| `subscribe({channels, ...})` | Rejestruje subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usuwa subskrypcję należącą do połączenia wywołującego |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody są dostępne dla przeglądających. Publikacja odbywa się wewnętrznie w obrębie demona.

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

Międzywęzłowe operacje floty: rejestracja węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Efekt |
| ------ | ------ |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja jednego węzła |
| `getSummary()` | Zagregowany stan zdrowia / liczniki |
| `registerNode(registration)` | Dodaje węzeł do floty |
| `removeNode({nodeId})` | Usuwa węzeł |
| `setRole({nodeId, role})` | Awansuje / degraduje węzeł |
| `drainNode({nodeId})` | Zakłada blokadę umieszczania punktów końcowych (`{ success, drainRevision }`); działające procesy pozostają uruchomione |
| `resumeNode({nodeId, drainRevision})` | Zdejmuje blokadę umieszczania, gdy węzeł ma świeże bicie serca (`<= 30s`) i pasującą wartość `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Zdejmuje blokadę umieszczania na węźle offline i oznacza go jako offline (`admin`) |

Operacje odczytu (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
aktualizacje inwentarza oraz blokady umieszczania (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
wymagają roli `operator`; `releaseOfflineNode` wymaga roli `admin`. Harmonogram rejestruje lokalną żywotność względem własnego wpisu rejestracyjnego.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy kondycji — wykonują sprawdzenia HTTP / TCP / DB na żądanie.

| Metoda | Efekt |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji |
| `checkApps()` | Sondowanie każdej aplikacji |
| `checkInfrastructure()` | Sondowanie Postgres / Redis / itd. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (ingress) zarządzany przez hosta.

| Metoda | Efekt |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, środowisko, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Pobiera końcowe logi jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchamia zarządzany kontener (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Zatrzymuje zarządzany kontener (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usuwa zarządzany kontener (`ManagedContainerTarget`) |
| `reviewStack` | Bada infrastrukturę istniejącego stosu pod kątem jej zachowania bez uzgadniania jej stanu |
| `provisionStack` / `inspectHostServices` | Uzgadnia lub bada infrastrukturę na hoście wykonującym |
| `observeHostStartup` | Odpytuje wybrane jednostki hosta bez odczytu wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikuje i wybiera sprawdzony moduł Lua na zachowanej bramce w ramach zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguruje własność ruchu przychodzącego lub odczytuje stan skonfigurowany/zaobserwowany |
| `checkHostIngress` / `validateHostIngress` | Bada proponowaną zmianę i waliduje dane wejściowe publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikuje lub usuwa ruch przychodzący właściciela wraz z kontrolą generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywraca właściciela lub wycofuje przejęcie przy użyciu oczekiwanej generacji |
| `recoverHostIngress` | Odzyskuje przerwaną publikację ruchu przychodzącego |
| `observeStorage` / `storageActivity` | Odczytuje lokalne marginesy pamięci masowej, limity montowania oraz aktywne/wstrzymane rezerwacje wsadowe pamięci masowej (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Bada, rezerwuje, przesyła i rozlicza ograniczone bilety wsadowe pamięci masowej kontrolera (`CONTROL_PLANE_ROLES`) |

Użytkownicy z rolą przeglądającego mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie i usuwanie kontenerów
wymaga operatora lub administratora. Szczegóły połączeń, udostępnianie, inspekcja hosta
i wybór bramki dopuszczają operatorów, administratorów oraz uwierzytelnione
maszyny. Konfiguracja ruchu przychodzącego, wycofywanie przejęcia oraz odzyskiwanie wymagają roli `admin`
lub `service_role`. Poświadczenie usługi przyznaje dostęp wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Efekt |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usuwa poda |
| `getPodLogs({name, namespace?, tail?})` | Pobiera końcowe logi |
| `listDeployments({namespace?})` | Lista deploymentów |
| `scaleDeployment({name, replicas, namespace?})` | Skaluje |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Lista usług |
| `execInPod({pod, command, namespace?})` | Uruchamia polecenie w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Efekt |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje logi |
| `getLogStats()` | Statystyki rozmiaru logów i rotacji dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączne liczby przyjętych / odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({app, ...})` | Odczytuje lokalne pliki uruchomieniowe stdout/stderr (`service_role`) |

`omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtr pełnotekstowy to `search`, a nie `grep`, natomiast `streamLogs` działa w trybie
odpytywania (poll) — zwraca stronę kończącą się na chwili obecnej i nie utrzymuje otwartej
subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej kondycji lub zarządzać jej oprogramowaniem. Zobacz [dostarczanie i odzyskiwanie dla systemu Linux](./cluster.md#linux-system-delivery), aby poznać kolejność operacji.

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Sprawdzenia | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Siatka mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasywne odzyskiwanie etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm paska czasu pracy (uptime-bar), którego aplikacja webowa używa do rysowania
zielono-żółto-czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI i lokalny serwer MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja człowieka jest ponownie walidowana na granicy usługi. Mutacje muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Efekt |
| ------ | ------ |
| `createPipeline(definition)` | Definiuje potok |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowo zastępuje sprawdzoną definicję, zachowując jej ID oraz historię uruchomień |
| `getPipeline({id})` | Odczytuje jeden potok, jego rewizję oraz możliwość warunkowej aktualizacji |
| `listPipelines()` | Wyświetla listę wszystkich zarejestrowanych definicji |
| `listWorkspace({project, stack?, limit?})` | Zwraca definicje oraz historyczne podsumowania uruchomień dla wybranej przestrzeni roboczej. Definicje korzystają ze swoich bieżących celów, a uruchomienia z celów zapisanych w chwili przyjęcia. |
| `deletePipeline({id})` | Usuwa potok |
| `prepareRun({runId, id, expectedRevision, params?})` | Utrwala stabilne żądanie bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednokrotnie przejmuje sprawdzone żądanie lub odzyskuje jego istniejące potwierdzenie |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuuje od sprawdzonego punktu kontrolnego, zachowując ukończoną pracę i blokując niepewne efekty |
| `reconcileRun({runId})` | Bada zdalne potwierdzenia uruchomienia bez wysyłania dyspozycji, zachowując zbieżność celu lub nieznany wynik |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowuje i uruchamia w ramach tego samego kontraktu stabilnego identyfikatora uruchomienia |
| `cancelRun({runId})` | Żąda anulowania i oczekuje na zakończenie przejętego wykonania |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonymi danymi wyjściowymi na krok i diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; bez danych wyjściowych kroków i parametrów |
| `inspectPhysicalRestore({project, stack, ...})` | Bada próbę fizycznego odtworzenia PostgreSQL i jej zapisane dowody |

Zobacz [automatyzację Xec](./automation.md), aby poznać limity wykonania, przegląd rewizji, anulowanie oraz odzyskiwanie po awarii. Krok `kind: "release"` zawiera `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany właściciel rezydujący dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` przypisane do próby przechowują zaobserwowane dowody instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz [przypięte kroki wydań](./automation.md#execute-a-pinned-release). Proces potomny nie jest piaskownicą dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest dostępna wyłącznie dla administratora: przechwytuje deklaracje startowe (bootstrap) w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca pola `refreshed` oraz przypisane do poszczególnych aplikacji `failures`, zachowując poprzednie metadane w przypadku błędu. Operacje `getTopology` i `getTopologyWorkspace` dostępne dla roli `viewer` raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia dotyczące pokrycia bez importowania kodu startowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja dostępna dla roli `viewer`. Porównuje zachowane skróty archiwów i rozmiary w bajtach z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na węźle, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno czytelników-ludzi, jak i uwierzytelnione tożsamości usług klastra. Obie operacje działają wyłącznie w trybie odczytu, są ograniczone zasobowo i nie biorą udziału w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja dostępna dla roli `viewer`. Zwraca oznaczone znacznikami czasu wyniki sprawdzeń wymagań wstępnych, planowane zmiany oraz jawnie niezweryfikowane pokrycie bez alokowania zasobów ani importowania modułów startowych aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu środowiska uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą trwającą inspekcję. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia sprawdzenia wydań, operacje na kontach, własność infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------ |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje projektu i topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowy obszar roboczy | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymywanie i wznawianie u odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Trasowanie i przekazanie u odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczanie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydań | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracje i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` i `migrateRelease` (tylko dla administratora) przeglądają i uruchamiają przygotowane lokalne migracje wydania względem zachowanych powiązań PostgreSQL z osobnymi rejestrami dla każdego programu (odrzucanymi przez `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (tylko dla administratora) wiąże jednorazowe liczniki prób kontrolera na potrzeby wznawialnej wysyłki wydań, natomiast `checkRelease`/`deployReviewedRelease` akceptują parametr `applicationChange` (`{ add }` lub `{ returnOf }`) przy ustawieniu `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` jest dostępna wyłącznie dla administratora. Bez podania `review` prezentuje podgląd przeładowania bramy w lokalnym drzewie roboczym dla pojedynczej zmiany `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego repozytorium roboczego i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie `retainedStop` (zapisanego małymi literami identyfikatora UUID v4 bieżącego zakończonego zatrzymania `--keep-infrastructure` na wyłączonym lokalnym stosie) przeprowadza przegląd zimnej bramy repozytorium bez uruchamiania aplikacji (`savedStart: null`, `launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` wykonuje dokładnie to przejście i zapisuje zdarzenie audytowe `project.infrastructure.reload-gateway` (w tym `retainedStop`, jeśli występuje) bez utrwalania lokalnych ścieżek, zawartości plików ani obserwacji z procesów roboczych.

`reviewGatewayPreparation` oraz `retryPublishedApplications` (obie wyłącznie dla administratora) koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu konfiguracji bramy. `reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni selektor, obsługującą generację oraz dowód odrzucenia w ramach dzierżawy hosta, zwracając `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę dotyczącą wyłącznie zasobów statycznych bez ponownej instalacji aplikacji, zmiany selektora ani przeładowania bramy.

`updateProject({ name, path })` zmienia zapisaną lokalizację projektu, zachowując jego nazwę, historię wpisu, ustawienia włączonych stosów oraz przestrzeń nazw obszaru roboczego. Nazwa bazowa katalogu nie stanowi zmiany nazwy projektu. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest wczytywana ponownie z nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia wpis bez zmian. Do aktualizacji należy używać niezmiennego katalogu wydania; zmienne dowiązanie symboliczne `current` może w przeciwnym razie spowodować rozbieżność między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` oraz `resumeInstalledStack` roli `operator`; operacje CRUD na projektach (`addProject`, `updateProject`, `removeProject`) oraz operacje CRUD na stosach (`createStack`, `deleteStack`) roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one docelową intencję, a nie wykonywalną konfigurację wdrożeniową. Zobacz [kontrakt obszaru roboczego](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` oraz `stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny. Pominięcie parametru lub wartość `false` usuwa kontenery stosu po zatrzymaniu aplikacji; wartość `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby oraz `null` są nieprawidłowe. Tryb stanowi część skrótu przeglądu, planu węzła oraz podpisanego zezwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzony dowód zachowania zasobów zapisuje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, lecz wyłącza automatyczne uruchamianie aplikacji — tak samo jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonania dostępnej wyłącznie dla administratora ani nie nadaje roli `viewer` uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na szyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ----- |
| `get({key})` | Odszyfrowuje i odczytuje jeden sekret |
| `set({key, value})` | Szyfruje i zapisuje |
| `delete({key})` | Usuwa |
| `list()` | Zwraca listę kluczy (wartości są ukryte) |
| `generate({key, bytes?, encoding?})` | Generuje i zapisuje losowy sekret bez zwracania jego postaci jawnej |
| `copy({from, to})` | Kopiuje sekret między kluczami sejfu bez ujawniania jego postaci jawnej |

Zawsze wymaga roli `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (komunikacja usługa–usługa, używana w trybie klastrowym).

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobiera oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuje na węźle roboczym oznaczony incydent testowy dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytuje dowody z węzła roboczego dla pierwotnego zgłoszenia. Obie metody testów alertów wymagają roli `service_role`. |
| `ackDrained({ids})` | Potwierdza dane trwale przejęte przez wywołującego |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytuje ograniczoną stronę zachowanych metryk historycznych; dla administratora lub tożsamości usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicza zachowane dowody względem powiązanych z ładunkiem dowodów z bazy danych (wyłącznie tożsamość usługi) |

`drainBuffer` oraz `readUnverifiedMetrics` dopuszczają administratorów oraz uwierzytelnione maszyny. Wyłącznie rola `service_role` może potwierdzić pobraną partię lub rozliczyć historyczne dowody. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekazanie `restore: true` uruchamia naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła głównego (master) do pobierania partii `drainBuffer` z każdego węzła podrzędnego (slave). Węzeł główny przetwarza partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do momentu potwierdzenia. Odrzucone wpisy pozostają oczekujące. Wpisy trwale odrzucone są zapisywane w logach jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji należy sprawdzić oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzłów oraz logi sieci mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ----- |
| `getSnapshot({ fresh?, section? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon. Świeży odczyt oczekuje na jedno współdzielone zebranie danych, gdy buforowana migawka wygasła; przekaż `{ fresh: true, section: 'disks' }`, aby uzyskać lekki obiekt `DiskSnapshot`. |

Aplikacja internetowa wykorzystuje tę metodę na karcie informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Efekt |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekazywania (relay) dla autoryzowanych czytelników i węzłów maszynowych na serwerze master |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów objętych tabel (`TelemetryResetPreview`) oraz wydanie jednorazowego identyfikatora UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel i zatwierdzenie potwierdzenia audytu `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Odszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utraconej odpowiedzi potwierdzającej |

Workery wykorzystują uwierzytelniony protokół `OmnitronSync` do replikacji logów
i metryk; kontroler potwierdza zatwierdzone dane (zobacz
[dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem
audytu (workery/węzły podrzędne oraz demony korzystające wyłącznie z SQLite je
odrzucają). Każdy przegląd jest powiązany z `userId` i `sessionId` wywołującego,
zakresem `scope` (`'metrics' | 'logs' | 'both'`) oraz tożsamością bazy/tabeli
(`oid` i `pg_relation_filenode`), wygasa po 120 sekundach i jest zużywany przed
rozpoczęciem wykonywania operacji w bazie danych.

Współdzielone obiekty DTO i strażnicy typów czasu wykonania są eksportowane z
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`.
Zobacz [`omnitron telemetry reset`](./cli.md#telemetry-reset) oraz
[Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery i samodzielne demony raportują swój udział w klastrze. Dołączony do klastra kontroler przekazuje dodatkowo informacje o swojej dzierżawie PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Uprawnienia decyzyjne (authority), powód, trwała epoka, aktualność dzierżawy, obserwowany lider i liczba peerów |
| `stepDown()` | Lokalna degradacja i zwolnienie epoki tego kontrolera |
| `isLeader()` | Informacja, czy ten węzeł posiada potwierdzoną, aktualną dzierżawę |

Wszystkie odczyty wymagają roli viewer/operator/admin lub tożsamości usługi
płaszczyzny sterowania. Degradacja wymaga administratora. Poprzednie
anonimowe metody głosowania i sygnału heartbeat zostały usunięte. Obserwacja dzierżawy
nie stanowi bariery (fence) dla zdalnych efektów ubocznych; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie rozproszonych śladów (traces).

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów |
| `getTrace({traceId})` | Pojedynczy ślad |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / zakresu czasu |
| `getServiceMap()` | Wyznaczona topologia wywołań między usługami |

## Podsumowanie ról autoryzacji {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia + skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonywanie poleceń, automatyzacja, SSH, wyłączanie, sekrety, zmiany ról |
| anonymous   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania i sesji |

Metody w ramach tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`), działając na własnej tożsamości wywołującego
  — nie jest ograniczona wyłącznie do administratora.
- `OmnitronProject.listProjects` wymaga roli viewer;
  `OmnitronProject.startStack` wymaga roli operator; `OmnitronProject.deleteStack`
  wymaga roli admin.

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

Ten sam kod działa ze zdalnym demonem po zmianie adresu URL
(`tcp://server:9700`). Pakiet `@omnitron-dev/omnitron/dto/services` eksportuje także
współdzielone funkcje pomocnicze płaszczyzny sterowania, w tym `isLostRpcAcknowledgement` (odróżniającą
niejednoznaczną utratę transportu od potwierdzonego odrzucenia RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz
`projectStarterOptions`.

### Deklaracje rozruchu tylko dla żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt rozruchowy musi przyjmować żądania na przesuniętym
offsecie portu, odraczając jednocześnie zadania w tle wywołujące efekty uboczne
do czasu jawnej weryfikacji, wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)`
z `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja
odfiltrowuje moduły działające wyłącznie w tle bez portów nasłuchiwania ani
udostępnionej topologii, stosuje `spec.portOffset` i zabezpiecza hooki cyklu życia,
dzięki czemu czytelnicy metadanych i zwykli właściciele procesów nie mogą
przypadkowo uruchomić odroczonych workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody na poziomie operatora zmieniają stan aplikacji — udostępniaj je
  wyłącznie za odpowiednim uwierzytelnieniem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego połączenia
  RPC wybieraj wzorzec „uruchom i zapomnij” (rozpocznij operację i odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane workery przechowują wpisy replikacji w swojej kolejce wychodzącej. Monitoruj dostarczanie za pośrednictwem przypisanego węzła i jego potwierdzeń trwałego zapisu.
- **Traktowanie `OmnitronSync` jako publicznego API.** Jest to wewnętrzny
  mechanizm komunikacji między demonami. Jego struktura może ulec zmianie między
  wydaniami bez uprzedzenia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą używać `previewTests` do sprawdzenia zestawu testów dla
wskazanej rewizji projektu przed rozpoczęciem budowania. Metoda `prune` (tylko dla admina) przyjmuje
opcjonalny zakres `project`, chroni aktywne wybory stosu (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody
workerów lub konsumentów) wraz z historią audytu, odrzuca przestarzałe `apply: true` i przed
usunięciem artefaktów wymaga 64-znakowego szesnastkowego skrótu `review` zwróconego przez
podgląd. Wykonywanie budowania i stan artefaktów są oddzielone od historii wdrożeń.
Przebieg procesu opisano w [Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia metody `available` oraz `list` — obie ograniczone do administratorów.
Przed zinterpretowaniem pustego wyniku jako dowodu braku operacji sprawdź
dostępność audytu. Dziennik audytu odnotowuje, kto zażądał zmian w płaszczyźnie
sterowania oraz jakie były ich rezultaty.

## Administracja Console i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do Console](./access.md), aby poznać szczegóły transakcji, audytu i unieważniania dostępu.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Obszar roboczy SSH](./terminal.md), aby poznać szczegóły własności, weryfikacji hostów i ograniczonego binarnego I/O. Obie usługi działają na węźle nadrzędnym (master) i nie pełnią roli interfejsu API do obsługi kont użytkowników aplikacji.

## Dodatkowe metody usług demona {#additional-daemon-service-methods}

| Usługa | Metody publiczne |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Usługi obszaru roboczego plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to API administratora działające wyłącznie na serwerze master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają podania intencji audytu.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plikowy v1 wyłącznie dla uwierzytelnionych usługowych peerów płaszczyzny sterowania. Zapewnia dostęp do systemu operacyjnego, prywatną strefę przejściową (staging) oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zobacz [Obszar roboczy plików](./files.md).


Operacje zatrzymywania, wznawiania, trasowania i przekazywania po stronie odbiorcy w `OmnitronProject` przyjmują wyłącznie uwierzytelnione poświadczenia maszynowe.
Metody `stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Przed wprowadzeniem zmian węzły weryfikują własność i dopuszczenie (admission). Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu połączenia transportowego.

`OmnitronProject` koordynuje również przeglądane addytywne migracje PostgreSQL
za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując blokowanie
pisarzy (writer fencing) oraz trwały zapis wyniku do niezależnej lokalnej usługi
odbiorcy na gnieździe Unix — `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
z `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` udostępnia ponadto
`markNotificationsRead` (oraz `inboxFor` w `notifications`) obok
`OmnitronAlerts.markNotificationsRead` w celu synchronizacji potwierdzeń odczytu prywatnej
skrzynki odbiorczej przez Netron (`daemon.inbox_changed`). Mutacje kontenerów w
`OmnitronInfra` przyjmują `ManagedContainerTarget` (`expectedContainerId`), dzięki czemu
nieaktualna akcja nie zadziała na odtworzonym kontenerze. Zobacz
[Przeglądane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` + model autoryzacji
- [Architektura](./architecture.md) — gdzie znajdują się te usługi
- [CLI](./cli.md) — większość poleceń mapuje się bezpośrednio na jedną z tutejszych metod
- [Console](./console.md) — aplikacja webowa korzysta z tych samych usług
