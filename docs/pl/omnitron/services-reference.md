---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody i role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Dokumentacja usług {#services-reference}

Poniżej znajdziesz identyfikatory usług oraz liczbę metod publicznych dla [zindeksowanych źródeł](../reference/api-index.mdx). To, jakie wywołania może wykonać klient, zależy od ról, ograniczeń transportowych i włączonych modułów. Lokalny administrator oraz przyłączony węzeł partnerski korzystają z różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Zweryfikuj tę stronę ponownie z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własną, osobno pobraną kopią roboczą źródeł Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Kontrola odczytuje każdą klasę usługi i jej własne metody `@Public` z demona oraz zaimportowanej usługi kondycji Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcję pobrania źródeł](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterowania i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja użytkownika / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (odczyt + własne potwierdzenia przeczytania) + operator (modyfikacje) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszana (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacje) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Odczyty dla viewer oraz zmiany zasobów dla operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy wyświetlają podgląd grafów i zgłaszają propozycje pokoi. Administratorzy zarządzają aktywacjami, dostarczaniem oraz potwierdzeniami przeczytania. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Przyłączona tożsamość usługi i dopuszczenie transferu dla sondowania oraz potwierdzenia węzła partnerskiego. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Zasoby dla viewer, sterowanie kontenerami dla operator, zastrzeżone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Zasoby dla viewer, operacje na pakietach dla operator, naprawy administracyjne, ćwiczenia i przejścia systemowe |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje przyłączoną tożsamość, podpis lub dowód właściwy dla danej ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja użytkownika / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Odczyty i przeglądy dla viewer, uruchamianie/zatrzymywanie dla operator, administrator zarządza rejestracjami, lokalnymi przeładowaniami bramy, zweryfikowanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Zasoby dla viewer, podgląd testów, logi, budowanie i atestacja dla operator, czyszczenie i nadpisania dla admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla operator, narzędzia o zasięgu tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, zastrzeżona naprawa oraz operacje ćwiczeniowe tylko dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (pozyskiwanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach i samodzielnych demonach:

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
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operator/płaszczyzny sterowania; `cleanup` i `evictApp` dla admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

Usługa `OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, jakie metody diagnostyczne dany demon udostępnia nieuwierzytelnionym połączeniom. Zaobserwowana ekspozycja jest zgłaszana jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług ma postać `Omnitron<Subsystem>` w zapisie PascalCase,
bez przyrostka wersji. Wyjątkiem jest `Health@1.0.0` i jego nazwa nie zostanie
zmieniona: jest to własna wersjonowana postać Netron, deklarowana przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten moduł,
więc to nie Omnitron decyduje o jej zmianie. Odpytuj ją wraz z
przyrostkiem.

## Co zawiera `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon zapisuje w logach posiadane identyfikatory.
Lista ta jest **nadzbiorem** tego, co opisano na tej stronie: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie świadczy o tym, że jest to usługa demona, a jej brak
na tej stronie nie oznacza luki.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI i aplikacja webowa robią pod spodem dokładnie to samo. Typowane interfejsy
klienta są publikowane z podścieżki `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); pozostałe usługi można odpytywać
bez typowania przez `queryInterface(serviceId)`.

## Zestawienie poszczególnych usług {#per-service-summary}

Każda podsekcja zawiera listę metod, które możesz wywołać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdziesz w plikach `src/services/<name>.rpc-service.ts`
oraz importowanych przez nie typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i dostarczanie powiadomień dla progów zdefiniowanych przez operatora (przekroczenie
wartości metryki, N awarii aplikacji itp.).

| Metoda | Działanie |
| ------ | ------ |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Modyfikacja reguły (opcjonalne `expectedRevision` chroni przed współbieżną edycją) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznaczenie alertu jako potwierdzonego |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby uwzględnić stan przeczytania dla danego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisanie potwierdzeń przeczytania w skrzynce alertów dla danego użytkownika (`viewer`+) |
| `getSummary()` | Zagregowane liczniki (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wystawianie tokenów JWT.

| Metoda | Działanie |
| ------ | ------ |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca token JWT i identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie czasu wygaśnięcia sesji |
| `signOut({sessionId})` | Zakończenie sesji |
| `getActiveSessions()` | Lista aktywnych sesji samego wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają flagę `allowAnonymous` (poświadczeniem jest identyfikator sesji lub token).
`getActiveSessions` oraz `changePassword` mają dekorator
`@Public({ auth: true })` — może je wywołać dowolny uwierzytelniony klient w odniesieniu do
własnej tożsamości (bez wymogu roli administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, przywracanie oraz harmonogramowanie.

| Metoda | Działanie |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zapisanie `storage-objects` (jawnie wskazany zasobnik) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza baz danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, następne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym zweryfikowane nieznane kopie zapasowe |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, gdy go brak |
| `cancelOperation({id, revision})` | Żądanie anulowania dokładnie wskazanej, zweryfikowanej rewizji operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie właściciela backendu; nigdy nie ponawia skutku operacji |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisanie decyzji administratora zezwalającej na nową kopię zapasową przy zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Odczyty (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda mutacja wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
jego ponowne użycie nie uruchamia ponownie kopii zapasowej ani przywracania. Przed anulowaniem
lub uzgodnieniem należy odczytać najnowsze potwierdzenie: zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki zakończenie nie zostanie potwierdzone, i nie
cofa zapisów w bazie danych już zastosowanych przez przywracanie. Uzgadnianie obserwuje
zarejestrowany zasób wykonania; nie może wnioskować o powodzeniu na podstawie braku procesu ani
ponawiać niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
i dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania w trybie online/offline
oraz wymaganie zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zapewniający zgodność ze starszymi rekordami operacji na poziomie poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | --------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca żądanie: użyj przepływu pracy wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek mutacją; wybierz poprzednie wydanie przez przepływ pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano żadnego wykonawcy artefaktów dla pojedynczych aplikacji |

Historyczne etykiety strategii są przechowywane wyłącznie jako zapisane dyspozycje, a nie dowód przeprowadzonego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i SSH.

| Metoda | Działanie |
| ------ | --------- |
| `discoverContainers()` | Skanowanie lokalnego Dockera |
| `discoverNodes({hosts})` | Skanowanie podanych hostów przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa magistrala zdarzeń oparta na Netron. Aplikacja webowa subskrybuje tu
aktualizacje interfejsu użytkownika na żywo.

| Metoda | Działanie |
| ------ | --------- |
| `subscribe({channels, ...})` | Rejestracja subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usunięcie subskrypcji należącej do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają rolę obserwatora (`viewer`). Publikacja odbywa się wewnętrznie po stronie demona.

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

Operacje na flocie między węzłami: rejestracja węzłów, opróżnianie (drain) i przypisywanie ról.

| Metoda | Działanie |
| ------ | --------- |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja jednego węzła |
| `getSummary()` | Zagregowany stan kondycji / liczby |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie |
| `setRole({nodeId, role})` | Awansowanie / degradacja węzła |
| `drainNode({nodeId})` | Odprowadzenie obciążeń z węzła |

Odczyty (`listNodes`, `getNode`, `getSummary`) wymagają uprawnień `viewer`,
natomiast mutacje (`registerNode`, `removeNode`, `setRole`, `drainNode`)
uprawnień `operator`. Harmonogram rejestruje lokalną żywotność (liveness) względem własnego wpisu rejestracyjnego.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy kondycji — wykonują na żądanie sprawdzenia HTTP / TCP / baz danych.

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sonda jednej aplikacji |
| `checkApps()` | Sonda każdej aplikacji |
| `checkInfrastructure()` | Sonda Postgres / Redis / itd. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (ingress) zarządzany przez hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Podgląd końcowych logów jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchomienie zarządzanego kontenera (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Zatrzymanie zarządzanego kontenera (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usunięcie zarządzanego kontenera (`ManagedContainerTarget`) |
| `reviewStack` | Inspekcja istniejącej infrastruktury stosu w celu jej zachowania bez uzgadniania stanu |
| `provisionStack` / `inspectHostServices` | Uzgodnienie lub inspekcja infrastruktury na hoście wykonawczym |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytu wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikacja i wybór zweryfikowanego modułu Lua na zachowanej bramie podczas zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ruchu przychodzącego lub odczyt stanu skonfigurowanego/zaobserwowanego |
| `checkHostIngress` / `validateHostIngress` | Inspekcja proponowanej zmiany i walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie ruchu przychodzącego właściciela z weryfikacją generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub cofnięcie przejęcia z użyciem oczekiwanej generacji |
| `recoverHostIngress` | Odzyskanie przerwanej publikacji ruchu przychodzącego |

Obserwatorzy (`viewer`) mogą odczytywać inwentarz oraz logi. Uruchamianie, zatrzymywanie i usuwanie kontenerów
wymaga roli operatora lub administratora. Szczegóły połączenia, udostępnianie, inspekcja hosta
oraz wybór bramy dopuszczają operatorów, administratorów i uwierzytelnione
maszyny. Konfiguracja ruchu przychodzącego, cofanie przejęcia i odzyskiwanie wymagają `admin`
lub `service_role`. Poświadczenie usługi przyznaje dostęp wyłącznie do tych metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetesem.

| Metoda | Działanie |
| ------ | --------- |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usunięcie poda |
| `getPodLogs({name, namespace?, tail?})` | Podgląd końcowych logów |
| `listDeployments({namespace?})` | Lista wdrożeń (Deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący (rolling restart) |
| `listServices({namespace?})` | Lista usług (Services) |
| `execInPod({pod, command, namespace?})` | Uruchomienie polecenia w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga uprawnień `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie logów i strumieniowanie.

| Metoda | Działanie |
| ------ | --------- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie logów |
| `getLogStats()` | Rozmiar logów i statystyki rotacji dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączna liczba przyjętych / odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({app, ...})` | Odczyt lokalnych plików uruchomieniowych stdout/stderr (`service_role`) |

`omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtrem pełnotekstowym jest `search`, a nie `grep`, zaś `streamLogs` działa
w trybie odpytywania (poll) — zwraca stronę kończącą się na chwili obecnej i nie utrzymuje otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, zbadać historię jej kondycji lub zarządzać jej oprogramowaniem. Zobacz [Dostarczanie i odzyskiwanie w systemie Linux](./cluster.md#linux-system-delivery), aby poznać kolejność operacji.

| Kategoria metod | Metody |
| --------------- | ------ |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Sprawdzenia | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Siatka (mesh) i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach (bundles) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasywne odzyskiwanie etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrożenie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm pasków dostępności (uptime-bar), którego aplikacja webowa używa do rysowania
zielono/żółto/czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI i lokalne MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego dzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają `admin`; sesja użytkownika jest ponownie weryfikowana na granicy usługi. Mutacje muszą zarejestrować intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | --------- |
| `createPipeline(definition)` | Zdefiniowanie potoku (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowe zastąpienie zweryfikowanej definicji z zachowaniem jej ID oraz historii uruchomień |
| `getPipeline({id})` | Odczyt jednego potoku, jego rewizji oraz możliwości aktualizacji warunkowej |
| `listPipelines()` | Lista wszystkich zarejestrowanych definicji |
| `listWorkspace({project, stack?, limit?})` | Zwrot definicji i podsumowań historycznych uruchomień dla wybranego obszaru roboczego. Definicje korzystają ze swoich bieżących celów, a uruchomienia z celów zapisanych w chwili dopuszczenia (admission). |
| `deletePipeline({id})` | Usunięcie potoku |
| `prepareRun({runId, id, expectedRevision, params?})` | Zapisanie stabilnego zlecenia bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednorazowe podjęcie zweryfikowanego zlecenia lub odzyskanie jego istniejącego potwierdzenia |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuacja od zweryfikowanego punktu kontrolnego z zachowaniem ukończonych prac i blokadą niepewnych efektów |
| `reconcileRun({runId})` | Inspekcja zdalnych potwierdzeń uruchomienia bez wysyłania zadań, z zachowaniem zbieżności celu lub nieznanego wyniku |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowanie i uruchomienie w ramach tego samego kontraktu stabilnego run-ID |
| `cancelRun({runId})` | Zgłoszenie anulowania i oczekiwanie na posiadane wykonanie |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonym wyjściem per krok oraz diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; bez wyjścia kroków i parametrów |
| `inspectPhysicalRestore({project, stack, ...})` | Inspekcja próby fizycznego przywracania bazy PostgreSQL oraz zapisanych dowodów |

Zobacz [Automatyzacja Xec](./automation.md), aby poznać limity wykonania, przegląd rewizji, anulowanie i odzyskiwanie po awariach. Krok `kind: "release"` przenosi `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz ścieżkę skompilowanego punktu wejścia względną wobec pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób oddzielają zaobserwowane dowody instalacji i właściciela od zapisanej definicji. Zobacz [przypięte kroki wydań](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy (sandbox) dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest dostępne wyłącznie dla roli `admin`: przechwytuje deklaracje startowe (bootstrap) w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w razie błędu. Metody `getTopology` i `getTopologyWorkspace` dla roli `viewer` raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia o pokryciu bez importowania kodu startowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja dla roli `viewer`. Porównuje zachowane skróty archiwów i liczby bajtów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane budowania frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na węźle, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza czytelników będących ludźmi oraz uwierzytelnione tożsamości usług klastra. Obie operacje są wyłącznie do odczytu, ograniczone i nieobecne w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja dla roli `viewer`. Zwraca opatrzone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawne niezweryfikowane pokrycie bez alokacji zasobów ani importowania kodu startowego aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu uruchomieniowego co Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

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
| Zatrzymywanie i wznawianie u odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Trasowanie i przekazanie u odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczanie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
jest dostępne wyłącznie dla roli `admin`. Bez parametru `review` generuje podgląd
przeładowania bramy lokalnego drzewa roboczego dla pojedynczej zmiany `lua/*.lua`
pomiędzy dwoma różnymi 40-znakowymi commitami Git względem zamontowanego checkoutu
i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie
`retainedStop` (UUID v4 zapisanego małymi literami dla bieżącego ukończonego
zatrzymania `--keep-infrastructure` na wyłączonym stosie lokalnym) dokonuje
przeglądu bramy zimnego checkoutu bez uruchamiania aplikacji (`savedStart: null`,
`launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu
SHA-256 `review` aplikuje dokładnie to przejście i audytuje
`project.infrastructure.reload-gateway` (w tym `retainedStop`, jeśli występuje)
bez utrwalania ścieżek lokalnych, zawartości plików ani obserwacji z workera.

`reviewGatewayPreparation` oraz `retryPublishedApplications` (obie wyłącznie dla
roli `admin`) koordynują przeglądane odzyskiwanie po odrzuconym bezpośrednim
przesłaniu do bramy. `reviewGatewayPreparation` weryfikuje oba zainstalowane
drzewa aplikacji, bezpośredni selektor, generację obsługującą oraz dowód
odrzucenia w ramach dzierżawy hosta, zwracając `{ gatewayReview }`. Przekazanie
`gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę
wyłącznie dla zasobów statycznych bez ponownej instalacji aplikacji, zmiany
selektora ani przeładowywania bramy.

`updateProject({ name, path })` zmienia zapisaną lokalizację, zachowując nazwę
projektu, historię zapisu, ustawienia włączonych stosów oraz przestrzeń nazw
przestrzeni roboczej. Nazwa bazowa katalogu nie stanowi żądania zmiany nazwy.
Przed przeniesieniem projektu do innego katalogu wydania zatrzymaj uruchomione i
uruchamiane stosy. Konfiguracja zostanie ponownie wczytana z nowej ścieżki przy
następnym uruchomieniu. Odrzucona ścieżka pozostawia wpis bez zmian. Do
aktualizacji używaj niezmiennego katalogu wydania; zmienne dowiązanie symboliczne
`current` może w przeciwnym razie spowodować rozbieżność między definicjami
procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli
`viewer`; `startStack`, `stopStack` oraz `resumeInstalledStack` roli `operator`; operacje CRUD
na projektach (`addProject`, `updateProject`, `removeProject`) oraz CRUD na stosach
(`createStack`, `deleteStack`) roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one
docelową intencję, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` oraz
`stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam
ścisły tryb logiczny. Pominięcie lub `false` usuwa kontenery stosu po zatrzymaniu
aplikacji; `true` zachowuje je wraz z ich własnością. Łańcuchy znaków, liczby i
`null` są nieprawidłowe. Tryb ten stanowi część skrótu przeglądu, planu węzła
oraz podpisanego zezwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzone
pokwitowanie zachowania odnotowuje `keepInfrastructure: true`, `keptContainers`
oraz pustą listę `removedContainers`. Publiczne pole
`stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania
strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale
wyłącza automatyczne uruchamianie aplikacji, podobnie jak pełne zatrzymanie. Nie
dodaje ono ścieżki wykonania dostępnej wyłącznie dla administratora ani nie
nadaje roli `viewer` uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na szyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ----- |
| `get({key})` | Odszyfruj i odczytaj jeden sekret |
| `set({key, value})` | Zaszyfruj i zapisz |
| `delete({key})` | Usuń |
| `list()` | Wylistuj klucze (wartości ukryte) |
| `generate({key, bytes?, encoding?})` | Wygeneruj i zapisz losowy sekret bez zwracania jego tekstu jawnego |
| `copy({from, to})` | Skopiuj sekret między kluczami sejfu bez ujawniania jego tekstu jawnego |

Zawsze chronione rolą `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (usługa-do-usługi, używana w
trybie klastra).

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobierz oczekujące dane synchronizacji |
| `issueAlertDrill()` | Zakolejkuj oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytaj dowody z workera dla pierwotnego zgłoszenia. Obie metody ćwiczeń wymagają `service_role`. |
| `ackDrained({ids})` | Potwierdź to, co wywołujący trwale przejął |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytaj ograniczoną stronę zachowanych metryk historycznych; administrator lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicz zachowane dowody względem powiązanych z ładunkiem dowodów bazy danych (wyłącznie tożsamość usługi) |

`drainBuffer` oraz `readUnverifiedMetrics` akceptują administratorów i uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzić pobraną partię lub rozliczyć dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekaż `restore: true`, aby przeprowadzić naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna używa uwierzytelnionego połączenia mesh węzła głównego do
pobierania partii `drainBuffer` z każdego węzła podrzędnego. Węzeł główny wczytuje
partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do
ponowienia do momentu ich potwierdzenia. Odrzucone wpisy pozostają oczekujące.
Trwale odrzucone wpisy są rejestrowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji sprawdź oczekujące wpisy, ostatnie
potwierdzenie, osiągalność węzła oraz logi sieci mesh. Niedostępny odczyt
oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ----- |
| `getSnapshot({ fresh? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon. Świeży odczyt czeka na jedno współdzielone zbieranie danych, gdy buforowana migawka straciła aktualność. |

Aplikacja webowa wykorzystuje tę metodę na potrzeby karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Efekt |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekazywania (relay) dla uprawnionych czytelników i węzłów maszynowych na węźle master |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów objętych tabel (`TelemetryResetPreview`) oraz wydanie jednorazowego identyfikatora UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel (truncate) oraz zatwierdzenie potwierdzenia audytowego `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utraconej odpowiedzi potwierdzającej |

Workery używają uwierzytelnionego protokołu `OmnitronSync` do replikacji logów
i metryk; kontroler potwierdza zapisanie zatwierdzonych danych (zobacz
[dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu
(workery/węzły slave oraz demony korzystające wyłącznie z SQLite odrzucają je). Każdy przegląd jest powiązany z
wartościami `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) wywołującego oraz
tożsamością bazy danych i tabeli (`oid` oraz `pg_relation_filenode`), wygasa po 120
sekundach i jest zużywany przed rozpoczęciem wykonywania operacji w bazie danych.

Współdzielone obiekty DTO oraz strażniki typów czasu wykonania są eksportowane z
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`.
Zobacz [`omnitron telemetry reset`](./cli.md#telemetry-reset) oraz
[Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery oraz samodzielne demony zgłaszają swój udział w klastrze. Przyłączony kontroler raportuje dodatkowo swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Autorytet, przyczyna, trwała epoka, aktualność dzierżawy, obserwowany lider oraz liczba węzłów partnerskich |
| `stepDown()` | Lokalna degradacja i zwolnienie epoki tego kontrolera |
| `isLeader()` | Informacja, czy ten węzeł utrzymuje potwierdzoną, aktualną dzierżawę |

Wszystkie operacje odczytu wymagają roli `viewer`/`operator`/`admin` lub tożsamości usługi płaszczyzny sterowania.
Operacja `stepDown` wymaga roli administratora. Dawne
anonimowe metody głosowania i pulsu (heartbeat) zostały usunięte. Sama obserwacja dzierżawy nie
stanowi mechanizmu wykluczającego (fence) dla efektów zdalnych; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Przyjmowanie oraz odpytywanie rozproszonych śladów (traces).

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie partii spanów |
| `getTrace({traceId})` | Pobranie jednego śladu |
| `queryTraces(filter)` | Filtrowanie według usługi / czasu trwania / statusu / zakresu czasu |
| `getServiceMap()` | Wyliczona topologia wywołań między usługami |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja wyłącznie do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia i skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonywanie, automatyzacja, SSH, zamykanie systemu, sekrety, zmiany ról |
| anonimowy   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania i sesji |

Metody w tej samej usłudze mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest metodą anonimową;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`), działając na własnej tożsamości wywołującego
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

### Deklaracje rozruchu w trybie wyłącznie żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt rozruchowy musi przyjmować żądania na przesuniętym offsecie portu,
odraczając jednocześnie zadania działające w tle i wywołujące efekty uboczne do czasu jawnej weryfikacji,
wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)` z
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja ta
odfiltrowuje moduły działające wyłącznie w tle bez portów nasłuchiwania lub eksponowanej topologii,
stosuje `spec.portOffset` oraz zabezpiecza punkty zaczepienia cyklu życia, aby czytelnicy metadanych oraz
zwykli właściciele procesów nie mogli przypadkowo uruchomić odroczonych workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je wyłącznie
  za odpowiednim uwierzytelnieniem.
- **Długotrwałe wywołania po RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — preferuj wzorce fire-and-forget
  (uruchom zadanie; odpytuj status) zamiast długo utrzymywanego połączenia RPC.
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane workery przechowują wpisy replikacji w swojej kolejce wychodzącej (outbox). Monitoruj dostarczanie przez powiązany węzeł oraz jego potwierdzenia trwałości zapisu.
- **Traktowanie `OmnitronSync` jako publicznego API.** Jest to wewnętrzny mechanizm komunikacji między
  demonami. Jego kształt może ulec zmianie między wydaniami bez
  wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą używać `previewTests` do sprawdzenia doboru testów dla
żądanej rewizji projektu przed rozpoczęciem budowania. Wykonywanie budowania oraz stan artefaktów są oddzielone od historii
wdrożeń. Zobacz [Wydania i weryfikacja](./releases.md), aby zapoznać się z przepływem pracy.

`OmnitronAudit` udostępnia metody `available` oraz `list`, obie ograniczone do administratorów.
Sprawdź dostępność (`available`) przed zinterpretowaniem pustego wyniku jako dowodu na to, że żadna
operacja nie miała miejsca. Dziennik audytu rejestruje, kto żądał zmian
w płaszczyźnie sterowania oraz ich wyniki.

## Administracja Console i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do Console](./access.md), aby poznać szczegóły transakcji, audytu i unieważniania sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby zapoznać się z kwestiami własności, weryfikacji hosta i ograniczonego binarnego wejścia/wyjścia (I/O). Obie usługi działają na węźle master i nie stanowią API służących do obsługi kont w aplikacjach.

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


## Usługi przestrzeni roboczej plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Bramka ról |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to API administratora działające wyłącznie na węźle master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plikowy v1 wyłącznie dla uwierzytelnionych węzłów usługowych płaszczyzny sterowania. Implementuje dostęp na poziomie systemu operacyjnego, prywatną strefę przejściową (staging) oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zobacz [Przestrzeń robocza plików](./files.md).


Operacje zatrzymania odbiorcy, wznowienia, routingu oraz przekazania w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
`stopStack` oraz `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność oraz dopuszczenie przed zastosowaniem efektu. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu transportu.

`OmnitronProject` koordynuje również przeglądane addytywne migracje PostgreSQL
za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując wykluczanie zapisu (writer
fencing) oraz trwałe utrwalanie wyników do niezależnej lokalnej
usługi gniazda Unix odbiorcy `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
z `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` dodatkowo
udostępnia `markNotificationsRead` (oraz `inboxFor` w `notifications`) obok
`OmnitronAlerts.markNotificationsRead`, aby synchronizować potwierdzenia odczytu prywatnej skrzynki odbiorczej
przez Netron (`daemon.inbox_changed`). Mutacje kontenerów w
`OmnitronInfra` akceptują `ManagedContainerTarget` (`expectedContainerId`), dzięki czemu
nieaktualna akcja nie może zadziałać na odtworzonym kontenerze. Zobacz
[Zweryfikowane migracje addytywne PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` oraz model uwierzytelniania
- [Architektura](./architecture.md) — gdzie znajdują się te usługi
- [CLI](./cli.md) — większość poleceń mapuje się bezpośrednio na jedną z metod w tym dokumencie
- [Console](./console.md) — aplikacja webowa korzysta z tych samych usług
