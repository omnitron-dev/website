---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja referencyjna usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Dokumentacja referencyjna usług {#services-reference}

Sprawdź poniżej identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanego kodu źródłowego](../reference/api-index.mdx). Role, ograniczenia transportu oraz włączone moduły decydują o tym, jakie wywołania może wykonywać klient. Lokalny administrator oraz zarejestrowany węzeł równorzędny (peer) korzystają z różnych usług, aby przejrzeć transfer przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Sprawdź ponownie tę stronę z poziomu katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
ścieżką do osobno pobranego kodu źródłowego Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Skrypt sprawdzający odczytuje każdą klasę usługi i jej własne metody `@Public` z demona oraz zaimportowanej usługi kondycji Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Wymagania ról (typowe) |
| ---- | ----------------------------- | ------ | ---------------------- |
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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Odczyt dla roli viewer i zmiany zasobów dla roli operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy wyświetlają podgląd grafów i przesyłają propozycje pokoi. Administratorzy zarządzają aktywacjami, dostarczaniem i potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu dla sondy (probe) oraz potwierdzenia węzła równorzędnego. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Odczyt zasobów dla viewer, sterowanie kontenerami dla operator, zastrzeżone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Odczyt zasobów dla viewer, operacje na pakietach dla operator, naprawa, ćwiczenia (drills) i przejścia systemowe dla admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód specyficzny dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Odczyty i przeglądy dla viewer, uruchamianie/zatrzymywanie dla operator, administrator zarządza rejestracjami, przeładowaniami lokalnej bramy, zweryfikowanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorców poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Odczyt zasobów dla viewer, podgląd testów, logi, budowanie i atestacja dla operator, czyszczenie (pruning) i nadpisania dla admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla operator, narzędzia o zasięgu tury i lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, zastrzeżone operacje naprawy oraz operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przesyłanie) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach i samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Wymagania ról |
| ---- | ----------------------------- | ------ | ------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie (step-down) administratora |

Oraz główny nadzorca (supervisor):

| Plik | Identyfikator usługi | Metody | Wymagania ról |
| ---- | -------------------- | ------ | ------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszane — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia swoją fasadę metryk chronioną rolami i importuje usługę kondycji Titan:

| Plik | Identyfikator usługi | Metody | Wymagania ról |
| ---- | -------------------- | ------ | ------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operator/płaszczyzny sterowania; `cleanup` i `evictApp` dla admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, jakie metody diagnostyczne konkretny demon udostępnia nieuwierzytelnionemu połączeniu. Zauważone narażenie jest raportowane jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa formatu PascalCase `Omnitron<Subsystem>` bez
sufiksu wersji. `Health@1.0.0` stanowi wyjątek i nie zostanie
przemianowane: identyfikator ten jest własną wersjonowaną formą Netron, zadeklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może go zmienić. Odpytuj go z uwzględnieniem
sufiksu.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` kończy się niepowodzeniem, demon loguje identyfikatory, które posiada.
Ta lista jest **nadzbiorem** tej strony: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Nazwa na tej liście nie świadczy o tym, że jest to usługa demona, a jej brak
na tej stronie nie oznacza luki.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI oraz aplikacja webowa robią dokładnie to samo pod spodem. Typowane interfejsy
klienckie są publikowane z podścieżki `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); inne usługi można odpytywać
bez typowania przez `queryInterface(serviceId)`.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które możesz wywołać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w `src/services/<name>.rpc-service.ts`
oraz w importowanych tam typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów oraz dostarczanie powiadomień dla progów zdefiniowanych przez operatora (metryka
przekracza wartość, aplikacja uległa awarii N razy itp.).

| Metoda | Działanie |
| ------ | --------- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniuj nową regułę |
| `updateRule({id, expectedRevision?, ...})` | Zaktualizuj regułę (opcjonalne `expectedRevision` chroni przed współbieżnymi edycjami) |
| `deleteRule({id, expectedRevision?})` | Usuń regułę (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznacz jako potwierdzone |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby odwzorować stan odczytu dla danego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisz potwierdzenia odczytu ze skrzynki alertów dla danego użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze liczby (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wystawianie tokenów JWT.

| Metoda | Działanie |
| ------ | --------- |
| `signIn(credentials)` | Rozpocznij sesję; zwraca JWT + identyfikator sesji |
| `validateToken({token})` | Zweryfikuj JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Zweryfikuj identyfikator sesji |
| `refreshSession({sessionId})` | Odnów czas wygaśnięcia sesji |
| `signOut({sessionId})` | Zakończ sesję |
| `getActiveSessions()` | Wylistuj własne aktywne sesje wywołującego |
| `changePassword({oldPassword, newPassword})` | Samoobsługowa zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają ustawione `allowAnonymous` (poświadczeniem jest identyfikator sesji / token).
`getActiveSessions` oraz `changePassword` są oznaczone jako
`@Public({ auth: true })` — dostępne dla każdego uwierzytelnionego wywołującego, działającego na
własnej tożsamości (niewymagające uprawnień administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, przywracanie, harmonogramowanie.

| Metoda | Działanie |
| ------ | --------- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Przechwyć `storage-objects` (jawny bucket) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Utwórz kopię zapasową każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza bazy danych |
| `listBackups({database?})` | Wylistuj dostępne kopie zapasowe |
| `restoreBackup({backupId, operationId?})` | Przywróć z kopii zapasowej |
| `deleteBackup({backupId})` | Usuń plik kopii zapasowej |
| `setSchedule({database, cron})` | Skonfiguruj cykliczne kopie zapasowe |
| `getSchedule({database})` | Odczytaj bieżący harmonogram |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, następne uruchomienia oraz pokrycie stosów |
| `removeSchedule({database})` | Usuń harmonogram |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym zweryfikowane nieznane kopie zapasowe |
| `getOperation({id})` | Odczytaj zachowane potwierdzenie operacji lub `null`, gdy go brak |
| `cancelOperation({id, revision})` | Zażądaj anulowania dokładnie wskazanej, zweryfikowanej rewizji operacji |
| `reconcileOperation({id, revision})` | Sprawdź zachowane dowody wykonania po utracie własności przez backend; nigdy nie odtwarzaj ponownie efektu |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zarejestruj decyzję administratora zezwalającą na nową kopię zapasową przy jednoczesnym zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda mutacja wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
ponowne jego użycie nie wykonuje ponownie kopii zapasowej ani przywracania. Odczytaj najnowsze potwierdzenie
przed anulowaniem lub uzgadnianiem (reconciliation): zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki ukończenie nie zostanie potwierdzone, i nie
cofa zapisów w bazie danych już zastosowanych przez przywracanie. Uzgadnianie obserwuje
zarejestrowany zasób wykonania; nie może wnioskować o powodzeniu na podstawie brakującego procesu ani
ponownie uruchomić niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
oraz dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy (executor). Zobacz
[przegląd nieznanych kopii zapasowych](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania w trybie online/offline
oraz wymóg zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp w trybie zgodności do starszych rejestrów operacji dla poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odmawia wykonania: użyj przepływu wdrażania wydania/stosu |
| `rollback({app, deployedBy?})` | Odmawia przed jakąkolwiek mutacją; wybierz poprzednie wydanie w ramach przepływu stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rejestry operacji; etykiety nie stanowią dowodu istnienia artefaktu |
| `listDeployableApps()` | Pusta lista: nie zainstalowano żadnego wykonawcy artefaktów dla poszczególnych aplikacji |

Historyczne etykiety strategii są przechowywane jedynie jako odnotowane zlecenia, a nie dowód zrealizowanego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i SSH.

| Metoda | Działanie |
| ------ | ------ |
| `discoverContainers()` | Skanowanie lokalnego środowiska Docker |
| `discoverNodes({hosts})` | Skanowanie podanych hostów przez SSH |
| `scanAll()` | Skanowanie łączone |

Wykorzystywane przez polecenie `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa magistrala zdarzeń działająca w oparciu o Netron. Aplikacja webowa subskrybuje ją, aby otrzymywać aktualizacje interfejsu na żywo.

| Metoda | Działanie |
| ------ | ------ |
| `subscribe({channels, ...})` | Rejestruje subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usuwa subskrypcję należącą do połączenia wywołującego |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają obserwatorów. Publikacja ma charakter wewnętrzny dla demona.

Typowane stałe kanałów oraz ładunki zdarzeń są eksportowane z pakietu `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — w tym `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, a także typy `DaemonEvent<T>` i `EventChannel`):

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
| `getSummary()` | Zbiorczy stan zdrowia / liczniki |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie węzła |
| `setRole({nodeId, role})` | Awans / degradacja roli węzła |
| `drainNode({nodeId})` | Opróżnienie węzła z obciążeń (drain) |

Odczyty (`listNodes`, `getNode`, `getSummary`) wymagają uprawnień `viewer`, natomiast mutacje (`registerNode`, `removeNode`, `setRole`, `drainNode`) uprawnień `operator`. Harmonogram (scheduler) rejestruje lokalną żywotność w ramach własnego wpisu rejestracyjnego.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy stanu (health probes) — uruchamiają testy HTTP / TCP / DB w trybie doraźnym.

| Metoda | Działanie |
| ------ | ------ |
| `checkApp({appName, port?})` | Sprawdzenie jednej aplikacji |
| `checkApps()` | Sprawdzenie wszystkich aplikacji |
| `checkInfrastructure()` | Sprawdzenie Postgresa / Redisa itd. |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ruchem przychodzącym (ingress) zarządzanym przez hosta.

| Metoda | Działanie |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Pobranie końcówki logów jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchomienie zarządzanego kontenera (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Zatrzymanie zarządzanego kontenera (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usunięcie zarządzanego kontenera (`ManagedContainerTarget`) |
| `reviewStack` | Przegląd istniejącej infrastruktury stosu w celu jej zachowania bez uzgadniania (reconciliation) |
| `provisionStack` / `inspectHostServices` | Uzgodnienie lub inspekcja infrastruktury na hoście wykonawczym |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytu linii poleceń, logów ani danych uwierzytelniających |
| `selectGatewayModule` | Weryfikacja i wybór zweryfikowanego modułu Lua na zachowanej bramce w ramach zatrzymania po stronie odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ruchu przychodzącego (ingress) lub odczyt stanu skonfigurowanego/zaobserwowanego |
| `checkHostIngress` / `validateHostIngress` | Inspekcja proponowanej zmiany i walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie konfiguracji ingress właściciela z weryfikacją generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub wycofanie przejęcia z użyciem oczekiwanej generacji |
| `recoverHostIngress` | Odzyskanie przerwanej publikacji konfiguracji ingress |

Obserwatorzy (`viewer`) mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie oraz usuwanie kontenerów wymaga uprawnień operatora lub administratora. Szczegóły połączeń, udostępnianie zasobów, inspekcja hosta oraz wybór bramki dopuszczają operatorów, administratorów oraz uwierzytelnione maszyny. Konfiguracja ingress, wycofywanie przejęcia oraz odzyskiwanie wymagają roli `admin` lub `service_role`. Poświadczenie usługi nadaje dostęp wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetesem.

| Metoda | Działanie |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usunięcie poda |
| `getPodLogs({name, namespace?, tail?})` | Pobranie końcówki logów |
| `listDeployments({namespace?})` | Lista wdrożeń (deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący (rolling restart) |
| `listServices({namespace?})` | Lista usług (services) |
| `execInPod({pod, command, namespace?})` | Uruchomienie polecenia w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga uprawnień `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie logów i strumieniowanie.

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie logów |
| `getLogStats()` | Rozmiar logów i statystyki rotacji dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączna liczba przyjętych / odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({app, ...})` | Odczyt lokalnych plików uruchomieniowych stdout/stderr (`service_role`) |

Polecenie `omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że filtrem pełnotekstowym jest `search`, a nie `grep`, natomiast `streamLogs` działa w trybie odpytywania (poll) — zwraca stronę kończącą się na bieżącej chwili i nie utrzymuje otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej stanu zdrowia lub zarządzać jej oprogramowaniem. Zobacz [dostarczanie i odzyskiwanie dla systemu Linux](./cluster.md#linux-system-delivery), aby poznać kolejność operacji.

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Sieć mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenia dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie pasywnego etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Obejmuje mechanizm pasków dostępności (uptime bar), którego aplikacja webowa używa do rysowania zielonych, żółtych i czerwonych wskaźników dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI i lokalny MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają uprawnień `admin`; sesja człowieka jest ponownie walidowana na granicy usługi. Mutacje muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | ------ |
| `createPipeline(definition)` | Zdefiniowanie potoku (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowa zamiana zweryfikowanej definicji z zachowaniem jej ID oraz historii uruchomień |
| `getPipeline({id})` | Odczyt jednego potoku, jego rewizji oraz możliwości aktualizacji warunkowej |
| `listPipelines()` | Lista wszystkich zarejestrowanych definicji |
| `listWorkspace({project, stack?, limit?})` | Zwraca definicje i podsumowania historycznych uruchomień dla wybranej przestrzeni roboczej. Definicje korzystają ze swoich bieżących celów, a uruchomienia z celów zapisanych w momencie przyjęcia. |
| `deletePipeline({id})` | Usunięcie potoku |
| `prepareRun({runId, id, expectedRevision, params?})` | Utrwalenie stabilnego zlecenia bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednokrotne przejęcie zweryfikowanego zlecenia lub odzyskanie jego istniejącego potwierdzenia |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuacja od zweryfikowanego punktu kontrolnego z zachowaniem ukończonej pracy i blokowaniem niepewnych efektów |
| `reconcileRun({runId})` | Inspekcja zdalnych potwierdzeń uruchomienia bez wysyłania dyspozycji, z zachowaniem stanu zbieżności celu lub nieznanego wyniku |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowanie i uruchomienie w ramach tego samego kontraktu stabilnego identyfikatora uruchomienia |
| `cancelRun({runId})` | Zgłoszenie anulowania i oczekiwanie na posiadane wykonanie |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonym wyjściem dla poszczególnych kroków i diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; z wyłączeniem wyjścia kroków i parametrów |
| `inspectPhysicalRestore({project, stack, ...})` | Inspekcja próby fizycznego odtworzenia PostgreSQL oraz zapisanych dowodów |

Zobacz [automatyzacja Xec](./automation.md), aby poznać limity wykonania, przegląd rewizji, anulowanie i odzyskiwanie po awarii. Krok `kind: "release"` zawiera `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla każdej próby oddzielają zaobserwowane dowody instalacji i właściciela od zapisanej definicji. Zobacz [przypięte kroki wydań](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy (sandbox) dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest operacją wyłącznie dla administratorów: przechwytuje deklaracje startowe (bootstrap) w ograniczonych procesach potomnych i zapisuje ostatnią udaną migawkę. Zwraca `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w przypadku błędu. Operacje `getTopology` i `getTopologyWorkspace` dla roli `viewer` raportują źródło deklaracji, czas przechwycenia i ostrzeżenia o pokryciu bez importowania kodu startowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja roli `viewer`. Porównuje zachowane skróty archiwów i liczby bajtów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik węzłowy, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno czytelników-ludzi, jak i uwierzytelnione tożsamości usług klastra. Obie operacje są tylko do odczytu, ograniczone czasowo i nie występują w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja roli `viewer`. Zwraca oznaczone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawne niezweryfikowane pokrycie bez alokowania zasobów ani importowania kodu startowego aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu środowiska uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia sprawdzenia wydań, operacje na kontach, własność infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------ |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje projektu i topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowa przestrzeń robocza | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosu | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymywanie i wznawianie po stronie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazanie po stronie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczenie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` jest operacją wyłącznie dla administratorów. Bez podania `review` wyświetla podgląd lokalnego przeładowania bramy w drzewie roboczym dla pojedynczej zmiany `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego checkoutu i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie `retainedStop` (małoliterowego identyfikatora UUID v4 bieżącego zakończonego zatrzymania z flagą `--keep-infrastructure` na wyłączonym stosie lokalnym) przegląda bramę checkoutu na zimno bez uruchamiania aplikacji (`savedStart: null`, `launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` stosuje dokładnie to przejście oraz zapisuje zdarzenie audytu `project.infrastructure.reload-gateway` (wraz z `retainedStop`, jeśli występuje) bez rejestrowania ścieżek lokalnych, zawartości plików ani obserwacji workerów.

Operacje `reviewGatewayPreparation` i `retryPublishedApplications` (obie wyłącznie dla administratorów) koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy. `reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni selektor, generację obsługującą ruch oraz dowód odrzucenia w ramach dzierżawy hosta, zwracając `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych bez ponownego instalowania aplikacji, zmiany selektora ani przeładowania bramy.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację przy zachowaniu nazwy projektu, historii rejestracji, ustawień włączonych stosów oraz przestrzeni nazw obszaru roboczego. Nazwa bazowa katalogu nie oznacza prośby o zmianę nazwy. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest wczytywana ponownie z nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian. Do aktualizacji należy używać niemutowalnego katalogu wydania; w przeciwnym razie mutowalne dowiązanie symboliczne `current` może spowodować rozbieżność między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` i `resumeInstalledStack` wymagają `operator`; operacje CRUD projektów (`addProject`, `updateProject`, `removeProject`) oraz CRUD stosów (`createStack`, `deleteStack`) wymagają `admin`. Mutacje stanu docelowego (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Zapisują one docelową intencję, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` i `stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny. Pominięcie lub `false` usuwa kontenery stosu po zatrzymaniu aplikacji; `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby oraz `null` są nieprawidłowe. Tryb ten stanowi część skrótu przeglądu, planu węzła oraz podpisanego zezwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzony dowód zachowania rejestruje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb pomiędzy przeładowaniami strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne uruchamianie aplikacji, podobnie jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonania wyłącznie dla administratora ani nie przyznaje roli `viewer` uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ----- |
| `get({key})` | Odszyfruj i odczytaj jeden |
| `set({key, value})` | Zaszyfruj i zapisz |
| `delete({key})` | Usuń |
| `list()` | Wypisz klucze (wartości ukryte) |
| `generate({key, bytes?, encoding?})` | Wygeneruj i zapisz losowy sekret bez zwracania jego tekstu jawnego |
| `copy({from, to})` | Skopiuj sekret między kluczami sejfu bez ujawniania jego tekstu jawnego |

Zawsze chronione rolą `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Międzydemonowa synchronizacja stanu (komunikacja usługa-usługa, używana w trybie klastrowym).

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobierz oczekujące dane synchronizacji |
| `issueAlertDrill()` | Zakolejkuj oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytaj dowód workera dla oryginalnego zgłoszenia. Obie metody ćwiczeń wymagają `service_role`. |
| `ackDrained({ids})` | Potwierdź to, co wywołujący trwale przejął |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytaj ograniczoną stronę zachowanych metryk historycznych; tożsamość administratora lub usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicz zachowane dowody względem dowodów bazodanowych powiązanych z ładunkiem (wyłącznie tożsamość usługi) |

Operacje `drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzać pobraną partię lub rozliczać dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. W celu naprawy należy przekazać `restore: true`. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła nadrzędnego (master) do pobierania partii `drainBuffer` z każdego węzła podrzędnego (slave). Węzeł nadrzędny przetwarza partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia do momentu potwierdzenia. Odrzucone wpisy pozostają w kolejce oczekujących. Wpisy trwale odrzucone są rejestrowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji należy sprawdzić oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzła oraz logi sieci mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ----- |
| `getSnapshot({ fresh? }?)` | Procesor, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon hosta. Świeży odczyt czeka na jedno współdzielone zebranie danych, gdy buforowana migawka wygasła. |

Aplikacja webowa używa tej metody na potrzeby karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Efekt |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekazywania dla uprawnionych czytelników i węzłów maszynowych na węźle głównym |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów objętych tabel (`TelemetryResetPreview`) i wydanie jednorazowego identyfikatora UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel i zatwierdzenie potwierdzenia audytu `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utraconej odpowiedzi potwierdzającej |

Procesy robocze używają uwierzytelnionego protokołu `OmnitronSync` do replikacji
logów i metryk; kontroler potwierdza zatwierdzone dane (zob.
[dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu
(procesy robocze/podrzędne oraz demony korzystające wyłącznie z SQLite je odrzucają).
Każdy przegląd jest powiązany z identyfikatorami wywołującego `userId`, `sessionId`,
zakresem `scope` (`'metrics' | 'logs' | 'both'`) oraz tożsamością bazy danych/tabeli
(`oid` i `pg_relation_filenode`), wygasa po 120 sekundach i zostaje zużyty przed
rozpoczęciem wykonywania operacji w bazie danych.

Współdzielone obiekty DTO i strażniki typów czasu wykonania są eksportowane z
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`.
Zob. [`omnitron telemetry reset`](./cli.md#telemetry-reset) i
[Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, procesy robocze i samodzielne demony raportują swój udział w klastrze. Zarejestrowany kontroler dodatkowo raportuje swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Autorytet, przyczyna, trwała epoka, aktualność dzierżawy, obserwowany lider i liczba węzłów równorzędnych |
| `stepDown()` | Lokalna degradacja i zwolnienie epoki tego kontrolera |
| `isLeader()` | Informacja, czy ten węzeł posiada potwierdzoną aktualną dzierżawę |

Wszystkie odczyty wymagają roli viewer/operator/admin lub tożsamości usługi
płaszczyzny sterowania. Operacja step-down wymaga uprawnień administratora. Dawne
anonimowe metody głosowania i pulsu zostały usunięte. Sama obserwacja dzierżawy
nie stanowi bariery (fence) dla efektów zdalnych; zob. [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie śladów rozproszonych.

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów |
| `getTrace({traceId})` | Pobranie jednego śladu |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / przedziału czasu |
| `getServiceMap()` | Wyznaczona topologia wywołań usług |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia i skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonywanie, automatyzacja, SSH, zamykanie, sekrety, zmiany ról |
| anonimowy   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania i sesji |

Metody w tym samym serwisie mogą różnić się wymaganą rolą:
- `OmnitronAuth.signIn` jest anonimowe;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`), działając na własnej tożsamości wywołującego
  — nie jest ograniczone wyłącznie do administratora.
- `OmnitronProject.listProjects` wymaga roli viewer;
  `OmnitronProject.startStack` wymaga roli operator; `OmnitronProject.deleteStack`
  wymaga roli admin.

## Odpytywanie serwisu z własnego kodu {#querying-a-service-from-your-code}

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
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` eksportuje także
współdzielone funkcje pomocnicze płaszczyzny sterowania, w tym `isLostRpcAcknowledgement`
(rozróżniające niejednoznaczną utratę transportu od potwierdzonego odrzucenia RPC),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz
`projectStarterOptions`.

### Deklaracje rozruchu tylko dla żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt rozruchowy musi przyjmować żądania na przesuniętym
offsecie portu, odkładając jednocześnie zadania w tle wywołujące efekty uboczne
do czasu jawnej weryfikacji, wyeksportuj jego definicję za pomocą
`defineRequestOnly(input, spec)` z `@omnitron-dev/omnitron` (`RequestOnlyDefinition`,
`RequestOnlySpec`). Funkcja ta odfiltrowuje moduły działające wyłącznie w tle bez
portów nasłuchiwania lub wystawionej topologii, stosuje `spec.portOffset` i
pieczętuje hooki cyklu życia, tak aby czytniki metadanych oraz zwykli właściciele
procesów nie mogli przypadkowo uruchomić odroczonych procesów roboczych.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody na poziomie operatora zmieniają stan aplikacji — udostępniaj je
  wyłącznie za odpowiednim uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego wywołania
  RPC stosuj wzorce fire-and-forget (uruchom zadanie; odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane procesy
  robocze utrzymują wpisy replikacji w swojej kolejce wychodzącej. Monitoruj
  dostarczanie za pośrednictwem zarejestrowanego węzła i jego potwierdzeń trwałości.
- **Traktowanie `OmnitronSync` jako publicznego API.** To wewnętrzny mechanizm
  komunikacji między demonami. Jego kształt może się zmieniać między wydaniami
  bez wcześniejszego powiadomienia.

## Serwisy wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą użyć `previewTests`, aby sprawdzić wybór testów dla
żądanej rewizji projektu przed rozpoczęciem budowania. Wykonywanie budowania i stan
artefaktów są oddzielone od historii wdrożeń. Przepływ pracy opisano w dokumencie
[Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia `available` i `list`, obie ograniczone do administratorów.
Przed zinterpretowaniem pustego wyniku jako dowodu, że żadna operacja się nie odbyła,
należy sprawdzić dostępność. Ścieżka audytu rejestruje osoby zlecające zmiany w
płaszczyźnie sterowania oraz rezultaty tych zmian.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zob. [Dostęp do konsoli](./access.md), aby poznać szczegóły dotyczące transakcji, audytu i unieważniania sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zob. [Przestrzeń robocza SSH](./terminal.md), aby poznać zasady własności, weryfikacji hosta i ograniczonego binarnego I/O. Oba serwisy są rejestrowane na węźle głównym; nie są to interfejsy programistyczne do obsługi kont w aplikacjach.

## Dodatkowe metody serwisów demona {#additional-daemon-service-methods}

| Serwis | Metody publiczne |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Serwisy przestrzeni roboczej plików {#file-workspace-services}

| Plik | Identyfikator serwisu | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to API administratora działające wyłącznie na węźle głównym: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje autoryzację człowieka; mutacje oraz odczyty zawartości wymagają intencji audytu.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plikowy v1 wyłącznie od uwierzytelnionych równorzędnych usług płaszczyzny sterowania. Implementuje dostęp do systemu operacyjnego, prywatne buforowanie przejściowe i trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zob. [Przestrzeń robocza plików](./files.md).


Operacje zatrzymania, wznowienia, routingu i przekazania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenie maszynowe.
`stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność i dopuszczenie przed zastosowaniem efektu. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu transportu.

`OmnitronProject` koordynuje również recenzowane addytywne migracje PostgreSQL
za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując izolację
zapisującego (writer fencing) i trwałe utrwalanie wyników do niezależnego lokalnego
serwisu `OmnitronPreservedDataOwner` działającego na gnieździe Uniksa po stronie odbiorcy
(`serveMigrationDataOwner` z `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows`
dodatkowo udostępnia `markNotificationsRead` (oraz `inboxFor` w `notifications`) obok
`OmnitronAlerts.markNotificationsRead`, aby synchronizować potwierdzenia odczytu
prywatnej skrzynki odbiorczej przez Netron (`daemon.inbox_changed`). Mutacje kontenerów w
`OmnitronInfra` akceptują `ManagedContainerTarget` (`expectedContainerId`), dzięki czemu
nieaktualne żądanie nie może zadziałać na odtworzonym kontenerze. Zob.
[Recenzowane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz też {#see-also}

- [Demon](./daemon.md) — serwis `OmnitronDaemon` + model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te serwisy
- [CLI](./cli.md) — większość poleceń odpowiada bezpośrednio jednej metodzie z tej listy
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych serwisów
