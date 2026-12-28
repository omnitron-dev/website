---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Wykaz usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody i role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# Wykaz usług {#services-reference}

Sprawdź identyfikator usługi i liczbę metod publicznych dla [zindeksowanego źródła](../reference/api-index.mdx) poniżej. Role, ograniczenia transportowe i włączone moduły określają, jakie wywołania może wykonać klient. Administrator lokalny oraz zarejestrowany węzeł równorzędny (peer) używają różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Sprawdź ponownie tę stronę z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własną, oddzielnie pobraną kopią roboczą źródeł Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Sprawdzenie odczytuje każdą klasę usługi i jej własne metody `@Public` z demona oraz zaimportowanej usługi health z pakietu Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje dotyczące kopii roboczej źródeł](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Wymagana rola (typowa) |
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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Odczyty dla viewer i zmiany inwentarza dla operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy przeglądają podglądy grafów i przesyłają propozycje pokojów. Administratorzy zarządzają aktywacjami, dostarczeniami i potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu dla sondy oraz potwierdzenia po stronie peera. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inwentarz dla viewer, sterowanie kontenerami dla operator, ograniczone operacje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inwentarz dla viewer, operacje na pakietach (bundle) dla operator, naprawa, ćwiczenia i przejścia systemowe dla admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód specyficzny dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Odczyty i przeglądy dla viewer, uruchamianie/zatrzymywanie dla operator, administrator zarządza rejestracjami, lokalnymi przeładowaniami bramy, recenzowanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz dla viewer, podgląd testów, logi, budowanie i atestacja dla operator, czyszczenie i nadpisania dla admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje w pokojach, narzędzia o zakresie tury i lokalnie podłączone adaptery dla operatora. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, ograniczona naprawa i operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przyjmowanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach i samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Wymagana rola |
| ---- | ----------------------------- | ------ | ------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i zrzeczenie się roli przez administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| ---- | -------------------- | ------ | ------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszane — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia swoją chronioną rolami fasadę metryk i importuje usługę health z pakietu Titan:

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| ---- | -------------------- | ------ | ------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operator/płaszczyzny sterowania; `cleanup` i `evictApp` dla admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, jakie metody diagnostyczne dany demon udostępnia nieuwierzytelnionemu połączeniu. Zaobserwowana ekspozycja jest raportowana jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług ma postać PascalCase `Omnitron<Subsystem>` bez
sufiksu wersji. `Health@1.0.0` jest wyjątkiem i nie zmieni
nazwy: identyfikator jest własną, wersjonowaną postacią Netron, zadeklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może go zmienić. Odpytuj go z dołączonym
sufiksem.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy `query_interface` zakończy się niepowodzeniem, demon loguje identyfikatory, które faktycznie posiada.
Lista ta jest **nadzbiorem** tej strony: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Nazwa na tej liście nie jest dowodem na istnienie usługi demona, a jej brak
na tej stronie nie oznacza luki.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI i aplikacja webowa robią pod spodem dokładnie to samo. Typowane interfejsy
klienckie są publikowane z podścieżki `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); pozostałe usługi można odpytywać bez
typowania przez `queryInterface(serviceId)`.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które możesz wywołać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdziesz w pliku `src/services/<name>.rpc-service.ts`
oraz w importowanych przez niego typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i dostarczanie powiadomień dla progów zdefiniowanych przez operatora (przekroczenie
wartości metryki, awaria aplikacji N razy itp.).

| Metoda | Działanie |
| ------ | --------- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Definicja nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Aktualizacja reguły (opcjonalne `expectedRevision` chroni przed równoległymi edycjami) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznaczenie jako potwierdzone |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby odwzorować stan odczytu dla użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapis potwierdzeń odczytu skrzynki alertów dla użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze liczby (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami i wystawianie tokenów JWT.

| Metoda | Działanie |
| ------ | --------- |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca JWT i identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie czasu wygaśnięcia sesji |
| `signOut({sessionId})` | Zamknięcie sesji |
| `getActiveSessions()` | Lista własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samoobsługowa zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` są wszystkie oznaczone jako `allowAnonymous` (identyfikator sesji / token stanowi
poświadczenie). `getActiveSessions` i `changePassword` mają atrybut
`@Public({ auth: true })` — dostępne dla każdego uwierzytelnionego wywołującego, działającego na
własnej tożsamości (bez ograniczenia do roli admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Kopie zapasowe baz danych, przywracanie i harmonogramowanie.

| Metoda | Działanie |
| ------ | --------- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zapis stanu `storage-objects` (jawny zasobnik) lub `tor-keys` dla jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza baz danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Każdy skonfigurowany harmonogram |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, kolejne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym przejrzane kopie o nieznanym stanie |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, gdy nie istnieje |
| `cancelOperation({id, revision})` | Żądanie anulowania dokładnie tej przejrzanej rewizji operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie właściciela po stronie backendu; nigdy nie ponawia efektu |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapis decyzji administratora zezwalającej na nową kopię zapasową przy zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Odczyty (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda modyfikacja wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
jego ponowne użycie nie wykonuje kopii zapasowej ani przywracania ponownie. Przed anulowaniem
lub uzgodnieniem odczytaj najnowsze potwierdzenie: zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki zakończenie nie zostanie potwierdzone, i nie
cofa zapisów w bazie danych już zastosowanych przez przywracanie. Uzgodnienie obserwuje
zapisany zasób wykonawczy; nie może wywnioskować powodzenia na podstawie braku procesu ani
ponowić niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
i dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania
online/offline oraz wymaganie zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zapewniający zgodność do starszych wpisów operacji dla poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca żądanie: użyj przepływu wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca żądanie przed jakąkolwiek modyfikacją; wybierz poprzednie wydanie w przepływie stosu |
| `getHistory({app?, limit?})` | Zachowane starsze wpisy operacji; etykiety nie stanowią dowodu istnienia artefaktu |
| `listDeployableApps()` | Pusta lista: nie zainstalowano wykonawcy artefaktów dla pojedynczych aplikacji |

Historyczne etykiety strategii są zachowywane jako odnotowane żądania, a nie dowód zaimplementowanego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowisku Docker i przez SSH.

| Metoda | Działanie |
| ------ | ------ |
| `discoverContainers()` | Skanuj lokalne środowisko Docker |
| `discoverNodes({hosts})` | Skanuj podane hosty przez SSH |
| `scanAll()` | Połączone skanowanie |

Używane przez `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa magistrala zdarzeń działająca przez Netron. Aplikacja webowa
subskrybuje tutaj aktualizacje interfejsu użytkownika na żywo.

| Metoda | Działanie |
| ------ | ------ |
| `subscribe({channels, ...})` | Dodaj subskrybenta do rejestru; zwraca `subscriberId` |
| `unsubscribe()` | Usuń subskrypcję należącą do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają obserwatorów (rola viewer). Publikowanie zdarzeń odbywa się wewnętrznie w demonie.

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

Międzywęzłowe operacje na flocie: rejestrowanie węzłów, opróżnianie z obciążeń i ustawianie ról.

| Metoda | Działanie |
| ------ | ------ |
| `listNodes()` | Wszystkie węzły w rejestrze |
| `getNode({nodeId})` | Sprawdź jeden węzeł |
| `getSummary()` | Zagregowany stan zdrowia / liczby |
| `registerNode(registration)` | Dodaj węzeł do floty |
| `removeNode({nodeId})` | Usuń |
| `setRole({nodeId, role})` | Awansuj / degraduj węzeł |
| `drainNode({nodeId})` | Opróżnij węzeł z obciążeń |

Odczyty (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
modyfikacje (`registerNode`, `removeNode`, `setRole`, `drainNode`)
roli `operator`. Planista zapisuje lokalny stan aktywności względem własnego wpisu w rejestrze.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy stanu zdrowia — uruchamia testy HTTP / TCP / DB na żądanie.

| Metoda | Działanie |
| ------ | ------ |
| `checkApp({appName, port?})` | Sprawdź jedną aplikację |
| `checkApps()` | Sprawdź każdą aplikację |
| `checkInfrastructure()` | Sprawdź Postgres / Redis / inne usługi |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ingress należący do hosta.

| Metoda | Działanie |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Pobierz ostatnie wpisy logów jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchom zarządzany kontener (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Zatrzymaj zarządzany kontener (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usuń zarządzany kontener (`ManagedContainerTarget`) |
| `reviewStack` | Przejrzyj istniejącą infrastrukturę stosu pod kątem jej zachowania bez uzgadniania |
| `provisionStack` / `inspectHostServices` | Uzgodnij lub zbadaj infrastrukturę na hoście wykonującym operację |
| `observeHostStartup` | Odpytuj wybrane jednostki hosta bez odczytu wierszy poleceń, logów ani danych uwierzytelniających |
| `selectGatewayModule` | Zweryfikuj i wybierz przejrzany moduł Lua na zachowanej bramce podczas zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Skonfiguruj własność ingressu lub odczytaj stan skonfigurowany/obserwowany |
| `checkHostIngress` / `validateHostIngress` | Sprawdź proponowaną zmianę i zwaliduj dane wejściowe publikacji |
| `applyHostIngress` / `removeHostIngress` | Opublikuj lub usuń ingress właściciela z weryfikacją generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywróć właściciela lub cofnij przejęcie, używając oczekiwanej generacji |
| `recoverHostIngress` | Odzyskaj przerwaną publikację ingressu |

Obserwatorzy mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie i usuwanie kontenerów
wymaga roli operatora lub administratora. Dane połączenia, udostępnianie zasobów, inspekcja
hosta i wybór bramki dopuszczają operatorów, administratorów oraz uwierzytelnione
maszyny. Konfiguracja ingressu, wycofanie przejęcia i odzyskiwanie wymagają roli `admin`
lub `service_role`. Poświadczenie usługi uprawnia wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Działanie |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Wyświetl listę podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usuń poda |
| `getPodLogs({name, namespace?, tail?})` | Pobierz ostatnie logi |
| `listDeployments({namespace?})` | Wyświetl listę deploymentów |
| `scaleDeployment({name, replicas, namespace?})` | Skaluj |
| `restartDeployment({name, namespace?})` | Restart kroczący (rolling restart) |
| `listServices({namespace?})` | Wyświetl listę usług (services) |
| `execInPod({pod, command, namespace?})` | Uruchom polecenie w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie logów i strumieniowanie.

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruj logi |
| `getLogStats()` | Rozmiar logów i statystyki rotacji dla każdej aplikacji |
| `getIngestionStats()` | Łączna liczba przyjętych / odrzuconych wpisów i głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów od najstarszych (domyślnie 100) |
| `readLocalLaunchLogs({app, ...})` | Odczytaj lokalne pliki uruchomieniowe stdout/stderr (`service_role`) |

Polecenie `omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtr pełnotekstowy nazywa się `search`, a nie `grep`, natomiast `streamLogs` działa
w trybie odpytywania (polling) — zwraca stronę kończącą się na bieżącej chwili i nie utrzymuje
otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić maszynę wpisaną do rejestru, przejrzeć historię jej stanu zdrowia lub zarządzać jej oprogramowaniem. Kolejność operacji znajdziesz w sekcji [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------ |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Sprawdzenia | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Sieć mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa danych historycznych (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie etapu pasywnego | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Wdrażanie zarządzanego backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm pasków dostępności (uptime bar), którego aplikacja webowa używa do rysowania
zielonych, żółtych i czerwonych wskaźników.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI oraz lokalny serwer MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja ludzkiego użytkownika jest ponownie weryfikowana na granicy usługi. Modyfikacje muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | ------ |
| `createPipeline(definition)` | Zdefiniuj potok (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowo zastąp przejrzaną definicję, zachowując jej identyfikator i historię uruchomień |
| `getPipeline({id})` | Odczytaj jeden potok, jego rewizję oraz możliwość aktualizacji warunkowej |
| `listPipelines()` | Wyświetl wszystkie definicje zapisane w rejestrze |
| `listWorkspace({project, stack?, limit?})` | Zwróć definicje oraz historyczne podsumowania uruchomień dla wybranego obszaru roboczego. Definicje używają bieżących celów, a uruchomienia — celów zapisanych w momencie przyjęcia. |
| `deletePipeline({id})` | Usuń potok |
| `prepareRun({runId, id, expectedRevision, params?})` | Trwale zapisz stabilne żądanie bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednorazowo przejmij przejrzane żądanie lub odzyskaj jego istniejące potwierdzenie |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuuj od przejrzanego punktu kontrolnego, zachowując ukończoną pracę i blokując niepewne efekty |
| `reconcileRun({runId})` | Sprawdź zdalne potwierdzenia uruchomienia bez wysyłania zadań, zachowując zbieżność celu lub nieznany wynik |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotuj i uruchom przez ten sam kontrakt stabilnego identyfikatora uruchomienia |
| `cancelRun({runId})` | Zażądaj anulowania i zaczekaj na zakończenie posiadanego wykonania |
| `getRunStatus({runId})` | Jeden przebieg z ograniczonym rozmiarem wyjścia i diagnostyki dla każdego kroku |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; bez wyjścia kroków i parametrów |
| `inspectPhysicalRestore({project, stack, ...})` | Zbadaj próbę fizycznego odtworzenia PostgreSQL oraz jej zapisane dowody |

Limity wykonania, przegląd rewizji, anulowanie i odzyskiwanie po awariach opisano w sekcji [Automatyzacja Xec](./automation.md). Krok typu `kind: "release"` przenosi obiekt `PipelineReleaseTarget`: projekt, stos i aplikację zapisane w rejestrze, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób przechowują zaobserwowane dowody dotyczące instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz dokumentację [przypiętych kroków wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest dostępne wyłącznie dla administratora: przechwytuje deklaracje bootstrapu w ograniczonych procesach potomnych i zapisuje ostatnią udaną migawkę. Zwraca `refreshed` oraz listę błędów `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w razie niepowodzenia. Metody `getTopology` i `getTopologyWorkspace` dla roli viewer raportują źródło deklaracji, czas przechwycenia i ostrzeżenia o pokryciu bez importowania kodu bootstrapu. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja dla roli viewer. Porównuje skróty i rozmiary w bajtach zachowanych archiwów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na węźle, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno użytkowników z uprawnieniami odczytu, jak i uwierzytelnione tożsamości usług klastra. Obie metody działają wyłącznie w trybie odczytu, mają ograniczony zakres i nie są wywoływane podczas odpytywania statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja dla roli viewer. Zwraca opatrzone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawny wykaz niezweryfikowanego pokrycia bez udostępniania zasobów (provisioningu) i bez importowania bootstrapów aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu uruchomieniowego co Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżne żądania odczytu współdzielą bieżącą inspekcję. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia sprawdzanie wydań, operacje na kontach, zarządzanie własnością infrastruktury oraz potwierdzenia cyklu życia na poszczególnych węzłach.

| Kategoria metod | Metody |
| --------------- | ------ |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje i topologia projektu | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowa przestrzeń robocza | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymywanie i wznawianie na węźle docelowym | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazanie na węźle docelowym | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczenie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` jest dostępne wyłącznie dla administratora. Bez parametru `review` wyświetla podgląd lokalnego przeładowania bramki z drzewa roboczego dla pojedynczej zmiany w `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego katalogu roboczego i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 w polu `review` wykonuje dokładnie to przejście i zapisuje zdarzenie audytowe `project.infrastructure.reload-gateway` bez rejestrowania ścieżek lokalnych, zawartości plików ani obserwacji z workera.

`reviewGatewayPreparation` i `retryPublishedApplications` (obie dostępne wyłącznie dla administratora) koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramki. `reviewGatewayPreparation` sprawdza oba zainstalowane drzewa aplikacji, bezpośredni selektor, aktywnie obsługującą generację oraz dowody odrzucenia pod dzierżawą hosta i zwraca `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę obejmującą wyłącznie zasoby statyczne, bez ponownej instalacji aplikacji, zmiany selektora ani przeładowywania bramki.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację, zachowując nazwę projektu, historię rejestracji, ustawienia włączonych stosów oraz przestrzeń nazw obszaru roboczego. Nazwa bazowa katalogu nie stanowi żądania zmiany nazwy projektu. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest przeładowywana z nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia wpis bez zmian. Do aktualizacji należy używać niezmiennego katalogu wydania; w przeciwnym razie zmienne dowiązanie symboliczne `current` może sprawić, że definicje procesów i tożsamości zainstalowanych pakietów przestaną się zgadzać.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` i `resumeInstalledStack` wymagają roli `operator`; operacje CRUD na projektach (`addProject`, `updateProject`, `removeProject`) oraz na stosach (`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje docelowe (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Zapisują one intencję docelową, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` i `stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny (boolean). Pominięcie parametru lub wartość `false` powoduje usunięcie kontenerów stosu po zatrzymaniu aplikacji; `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby i wartość `null` są nieprawidłowe. Wybrany tryb jest częścią skrótu przeglądu, planu węzła oraz podpisanego pozwolenia klastrowego; jego zmiana unieważnia przegląd. Potwierdzenie zachowania infrastruktury zapisuje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez odświeżenia strony i przeładowania backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne uruchamianie aplikacji — tak samo jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonawczej wyłącznie dla administratora ani nie nadaje roli viewer uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Działanie |
| ------ | --------- |
| `get({key})` | Odszyfrowuje i odczytuje pojedynczy sekret |
| `set({key, value})` | Szyfruje i zapisuje sekret |
| `delete({key})` | Usuwa sekret |
| `list()` | Wyświetla listę kluczy (wartości są ukryte) |
| `generate({key, bytes?, encoding?})` | Generuje i zapisuje losowy sekret bez zwracania jego jawnej postaci |
| `copy({from, to})` | Kopiuje sekret między kluczami sejfu bez ujawniania jego jawnej postaci |

Dostęp jest zawsze ograniczony do roli `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (komunikacja między usługami, używana w trybie klastrowym).

| Metoda | Działanie |
| ------ | --------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobiera oczekujące dane do synchronizacji |
| `issueAlertDrill()` | Kolejkuje oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytuje dowody z workera dla pierwotnego zgłoszenia (ticket). Obie metody testowe wymagają roli `service_role`. |
| `ackDrained({ids})` | Potwierdza dane trwale odebrane przez wywołującego |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytuje ograniczoną stronę zachowanych metryk historycznych; dla administratora lub tożsamości usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicza zachowane dowody na podstawie dowodów bazodanowych powiązanych z ładunkiem (wyłącznie tożsamość usługi) |

`drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzać pobrane partie lub rozliczać dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja; przekazanie `restore: true` wykonuje naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna używa uwierzytelnionego połączenia mesh węzła master do pobierania partii `drainBuffer` z każdego węzła slave. Węzeł master zapisuje partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponownej próby do momentu ich potwierdzenia. Odrzucone wpisy pozostają w stanie oczekiwania. Wpisy trwale porzucone są logowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji należy sprawdzić oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzłów oraz logi sieci mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległych wpisów.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getSnapshot({ fresh? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery i działający demon. Świeży odczyt oczekuje na jedno współdzielone zebranie danych, gdy buforowana migawka się zestarzeje. |

Aplikacja webowa wykorzystuje tę metodę w karcie informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` zwraca statystyki przekazywania (relay) uprawnionym czytelnikom oraz równorzędnym węzłom maszynowym na węźle master. Workery używają uwierzytelnionego protokołu `OmnitronSync` do replikacji logów i metryk. Kontroler potwierdza zatwierdzone dane. Zobacz [dowody replikacji](./cluster.md).

Administrator sprawdza listę tabel za pomocą `previewReset({ scope })` i potwierdza czyszczenie przez `resetHistory({ scope, review })`. Kontroler zapisuje potwierdzenie w tej samej transakcji. Odczytaj je przez `resetReceipt({ scope, review })`. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery i samodzielne demony zgłaszają udział. Dołączony kontroler dodatkowo raportuje dzierżawę PostgreSQL.

| Metoda | Działanie |
| --- | --- |
| `getClusterState()` | Autorytet, powód, trwała epoka, świeżość dzierżawy, obserwowany lider i liczba węzłów równorzędnych |
| `stepDown()` | Lokalnie degraduje rolę i zwalnia epokę tego kontrolera |
| `isLeader()` | Informuje, czy ten węzeł posiada potwierdzoną świeżą dzierżawę |

Wszystkie operacje odczytu wymagają roli viewer/operator/admin lub tożsamości usługi płaszczyzny sterowania. Ustąpienie z roli lidera wymaga uprawnień administratora. Dawne anonimowe metody głosowania i heartbeat zostały usunięte. Obserwacja dzierżawy nie stanowi mechanizmu odcięcia (fence) dla zdalnych efektów ubocznych; zobacz [koordynację klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Przyjmowanie i odpytywanie rozproszonych śladów (trace).

| Metoda | Działanie |
| ------ | --------- |
| `ingestSpan(span)` | Przesyła pojedynczy span |
| `ingestBatch({spans})` | Przesyła wiele spanów |
| `getTrace({traceId})` | Zwraca pojedynczy ślad |
| `queryTraces(filter)` | Filtruje według usługi / czasu trwania / statusu / zakresu czasu |
| `getServiceMap()` | Wyprowadzona topologia wywołań usług |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja wyłącznie do odczytu |
| `operator`  | `operator`, `admin`                | Zarządzanie cyklem życia i skalowanie |
| `admin`     | tylko `admin`                      | Dowolne wykonywanie poleceń, automatyzacja, SSH, wyłączanie, sekrety, zmiany ról |
| anonimowy   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania i sesji |

Metody tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest dostępna anonimowo;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`) i operuje na własnej tożsamości wywołującego
  — nie wymaga uprawnień administratora.
- `OmnitronProject.listProjects` wymaga roli viewer;
  `OmnitronProject.startStack` wymaga roli operator; `OmnitronProject.deleteStack`
  wymaga roli admin.

## Odpytywanie usługi z własnego kodu {#querying-a-service-from-your-code}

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

Ten sam kod działa również ze zdalnym demonem po zamianie adresu URL
(`tcp://server:9700`).

### Deklaracje rozruchu wyłącznie do obsługi żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt rozruchowy musi przyjmować żądania na portach
przesuniętych o offset, odkładając jednocześnie zadania w tle wywołujące efekty
uboczne do momentu jawnej weryfikacji, wyeksportuj jego definicję za pomocą
`defineRequestOnly(input, spec)` z `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja odfiltrowuje moduły
działające wyłącznie w tle bez portów nasłuchujących ani ujawnionej topologii,
stosuje `spec.portOffset` oraz blokuje hooki cyklu życia, aby narzędzia
odczytujące metadane i zwykli właściciele procesów nie mogli przypadkowo
uruchomić odroczonych workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je
  wyłącznie za właściwym uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie,
  przywracanie kopii zapasowej) mogą trwać minutami — zamiast długo
  utrzymywanego wywołania RPC wybieraj wzorce typu fire-and-forget
  (uruchom operację i odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane workery
  przechowują wpisy replikacji w swojej skrzynce wychodzącej. Monitoruj
  dostarczanie poprzez przypisany w rejestrze węzeł oraz jego potwierdzenia
  utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** To wewnętrzny mechanizm
  komunikacji między demonami. Jego struktura może się zmieniać między wydaniami
  bez wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą użyć `previewTests`, aby sprawdzić dobór testów dla
żądanej rewizji projektu przed rozpoczęciem budowania. Wykonywanie kompilacji i stan
artefaktów są oddzielone od historii wdrożeń. Przepływ pracy opisano w dokumencie
[Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia `available` oraz `list` — obie ograniczone do
administratorów. Sprawdź dostępność, zanim zinterpretujesz pusty wynik jako
dowód, że żadna operacja się nie odbyła. Dziennik audytu zapisuje, kto zgłaszał
zmiany w płaszczyźnie sterowania oraz ich wyniki.

## Administracja konsoli i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Transakcje, audyt i unieważnianie opisano w dokumencie [Dostęp do konsoli](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Własność sesji, weryfikację hosta i ograniczone binarne operacje wejścia/wyjścia opisano w dokumencie [Przestrzeń SSH](./terminal.md). Obie usługi są udostępniane na węźle master; nie stanowią API do obsługi użytkownikami aplikacji.

## Dodatkowe metody usług demona {#additional-daemon-service-methods}

| Usługa | Publiczne metody |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Usługi przestrzeni plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | administrator + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to administracyjne API dostępne wyłącznie na węźle master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają podania intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plików w wersji v1 wyłącznie od uwierzytelnionych węzłów usługowych płaszczyzny sterowania. Realizuje dostęp do systemu operacyjnego, prywatną przestrzeń pośrednią oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zobacz [Przestrzeń plików](./files.md).


Operacje zatrzymania, wznowienia, routingu i przekazania po stronie odbiorcy w
`OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenie maszynowe.
`stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność oraz dopuszczalność żądania przed wprowadzeniem
zmiany. Ich trwałe potwierdzenia pozostają dostępne dla modułu sterującego po
przerwaniu transportu.

`OmnitronProject` koordynuje również addytywne migracje PostgreSQL poddawane
przeglądowi za pomocą sześciu metod (`planPreservedMigration`,
`preservedMigrationEnrollment`, `reviewPreservedMigration`,
`applyPreservedMigration`, `preservedMigrationStatus`,
`receivePreservedMigration`), delegując odcinanie procesów zapisujących oraz
trwałe zapisywanie wyniku do niezależnej lokalnej usługi
`OmnitronPreservedDataOwner` działającej po stronie odbiorcy na gnieździe Uniksa
(`serveMigrationDataOwner` z `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` udostępnia ponadto `markNotificationsRead` (oraz `inboxFor` w
`notifications`) obok `OmnitronAlerts.markNotificationsRead`, aby synchronizować
potwierdzenia przeczytania w prywatnej skrzynce odbiorczej przez Netron
(`daemon.inbox_changed`). Mutacje kontenerów w `OmnitronInfra` przyjmują
`ManagedContainerTarget` (`expectedContainerId`), aby nieaktualna akcja nie
mogła zadziałać na odtworzonym kontenerze. Zobacz
[Addytywne migracje PostgreSQL po przeglądzie](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz też {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` i model uwierzytelniania
- [Architektura](./architecture.md) — gdzie znajdują się te usługi
- [CLI](./cli.md) — większość poleceń odpowiada bezpośrednio pojedynczej metodzie opisanej na tej stronie
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych usług
