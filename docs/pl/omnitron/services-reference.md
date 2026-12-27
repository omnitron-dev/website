---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja referencyjna usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Dokumentacja referencyjna usług {#services-reference}

Poniżej znajdziesz identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanego źródła](../reference/api-index.mdx). Role, ograniczenia transportowe i włączone moduły decydują o tym, jakie wywołania klient może wykonać. Lokalny administrator oraz dołączony węzeł partnerski korzystają z różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Zweryfikuj tę stronę ponownie z poziomu katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własną, osobno pobraną kopią roboczą źródeł Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Sprawdzenie odczytuje każdą klasę usługi oraz jej własne metody `@Public` z demona i zaimportowanej usługi kondycji Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania źródeł](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterowania i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (odczyt) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszana (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrażanie/wycofywanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Odczyty dla viewer i zmiany zasobów dla operatora |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operatorzy wyświetlają podgląd grafów i przesyłają propozycje pokoi. Administratorzy obsługują aktywacje i dostarczenia. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, odwołuje, dostarcza oraz sprawdza potwierdzenie odbioru kontrolera docelowego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Dołączona tożsamość usługi oraz dopuszczenie transferu dla sondy partnerskiej i potwierdzenia odbioru. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inwentarz dla viewer, sterowanie kontenerami dla operatora, zastrzeżone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inwentarz dla viewer, operacje na pakietach dla operatora, naprawa przez admina, ćwiczenia i przejścia systemowe |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje dołączoną tożsamość, podpis lub dowód właściwy dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Odczyty i przeglądy dla viewer, uruchamianie/zatrzymywanie dla operatora, administrator obsługuje wpisy rejestracji, lokalne przeładowania bramy oraz protokół odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz dla viewer, podgląd testów, logi, budowanie i atestacja dla operatora, czyszczenie i nadpisania dla admina |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla operatora, narzędzia o zakresie tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, zastrzeżone operacje naprawy oraz ćwiczeń wyłącznie maszynowych |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statystyki przekaźnika wymagające uwierzytelnienia |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przesyłanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszana — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia swoją chronioną rolami fasadę metryk oraz importuje usługę kondycji Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty dla viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operatora/płaszczyzny sterowania; `cleanup` i `evictApp` dla admina |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 metod szczegółowych wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, które metody diagnostyczne dany demon udostępnia nieuwierzytelnionemu połączeniu. Zaobserwowaną ekspozycję raportuje jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa postaci PascalCase `Omnitron<Subsystem>` bez
przyrostka wersji. `Health@1.0.0` jest wyjątkiem i jego nazwa nie ulegnie
zmianie: identyfikator to własna wersjonowana forma Netron, deklarowana przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc to nie omnitron może ją zmienić. Odpytuj ją wraz z
przyrostkiem.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon zapisuje w logach posiadane identyfikatory.
Lista ta jest **nadzbiorem** tej strony: nadzorowane aplikacje wpisują
własne usługi do tego samego rejestru Netron. Aplikacja może
wpisać `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie świadczy o tym, że jest to usługa demona, a jej brak
na tej stronie nie świadczy o luce.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI oraz aplikacja webowa robią pod spodem dokładnie to samo. Typowane interfejsy
klienta są publikowane spod podścieżki `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); inne usługi można odpytywać
w sposób nietypowany przez `queryInterface(serviceId)`.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które możesz wywołać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdziesz w `src/services/<name>.rpc-service.ts`
oraz w importowanych tam typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i dostarczanie powiadomień dla progów zdefiniowanych przez operatora (metryka
przekracza wartość, aplikacja uległa awarii N razy itd.).

| Metoda | Efekt |
| ------ | ------ |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Definiuje nową regułę |
| `updateRule({id, updates})` | Aktualizuje regułę |
| `deleteRule({id})` | Usuwa regułę |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznacza jako potwierdzony |
| `getActiveAlerts()` | Aktualnie aktywne, nierozwiązane alerty |
| `getSummary()` | Łączne liczby (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, obsługa sesji, wystawianie tokenów JWT.

| Metoda | Efekt |
| ------ | ------ |
| `signIn(credentials)` | Rozpoczyna sesję; zwraca JWT i identyfikator sesji |
| `validateToken({token})` | Weryfikuje token JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikuje identyfikator sesji |
| `refreshSession({sessionId})` | Odnawia czas wygaśnięcia sesji |
| `signOut({sessionId})` | Zamyka sesję |
| `getActiveSessions()` | Zwraca listę własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają ustawienie `allowAnonymous` (poświadczeniem jest identyfikator sesji / token).
`getActiveSessions` oraz `changePassword` są oznaczone jako
`@Public({ auth: true })` — może je wywołać każdy uwierzytelniony klient, działając na
własnej tożsamości (bez ograniczenia do administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, przywracanie, planowanie harmonogramu.

| Metoda | Efekt |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Przechwytuje `storage-objects` (jawny zasobnik) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Tworzy kopie zapasowe wszystkich baz danych widniejących w rejestrze |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza bazy danych |
| `listBackups({database?})` | Wyświetla listę dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywraca stan z kopii zapasowej |
| `deleteBackup({backupId})` | Usuwa plik kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguruje cykliczne kopie zapasowe |
| `getSchedule({database})` | Odczytuje bieżący harmonogram |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu baz danych, wyniki harmonogramów, następne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usuwa harmonogram |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym przejrzane kopie o nieznanym wyniku |
| `getOperation({id})` | Odczytuje zachowane potwierdzenie operacji lub `null`, gdy go brakuje |
| `cancelOperation({id, revision})` | Wysyła żądanie anulowania dokładnie tej przejrzanej rewizji operacji |
| `reconcileOperation({id, revision})` | Sprawdza zachowane dowody wykonania po utracie własności po stronie backendu; nigdy nie ponawia samego efektu |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisuje decyzję administratora zezwalającą na nową kopię zapasową przy zachowaniu nieznanego wyniku oraz ograniczenia przywracania; dostępne od wersji 0.4.13 |

Napędzane przez polecenia `omnitron backup`. Odczyty (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda mutacja wymaga roli `admin`.

Identyfikator operacji oznacza jedną próbę;
jego ponowne użycie nie wykonuje kopii zapasowej ani przywracania po raz drugi. Odczytaj najnowsze potwierdzenie
przed anulowaniem lub uzgodnieniem: zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki zakończenie nie jest potwierdzone, i nie
cofa zapisów do bazy danych zastosowanych już przez przywracanie. Uzgadnianie obserwuje
zapisany zasób wykonania; nie może wnioskować o powodzeniu na podstawie braku procesu ani
ponawiać niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
oraz dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania w trybie online/offline
oraz wymaganie zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodnościowy do starszych rekordów operacji dla poszczególnych aplikacji.

| Metoda | Efekt |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca żądanie: użyj przepływu wdrażania wydań lub stosów |
| `rollback({app, deployedBy?})` | Odrzuca żądanie przed jakąkolwiek mutacją; wybierz poprzednie wydanie w ramach przepływu pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano żadnego wykonawcy artefaktów na poziomie pojedynczej aplikacji |

Historyczne etykiety strategii są zachowywane wyłącznie jako zapisane żądania, a nie jako dowód przeprowadzonego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów obsługiwanych przez Omnitron w środowiskach Docker i SSH.

| Metoda | Efekt |
| ------ | ------ |
| `discoverContainers()` | Skanuje lokalny Docker |
| `discoverNodes({hosts})` | Skanuje wskazane hosty przez SSH |
| `scanAll()` | Wykonuje skanowanie łączone |

Wykorzystywane przez polecenie `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca nad warstwą Netron. Aplikacja webowa subskrybuje ją na potrzeby aktualizacji interfejsu użytkownika na żywo.

| Metoda | Efekt |
| ------ | ------ |
| `subscribe({channels, ...})` | Dodaje subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usuwa subskrypcję należącą do połączenia wywołującego |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają rolę obserwatora (`viewer`). Publikowanie zdarzeń odbywa się wewnętrznie w ramach demona.

Typowane stałe kanałów oraz struktury ładunków zdarzeń są eksportowane z `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, a także typy `DaemonEvent<T>` i `EventChannel`):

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

Operacje międzywęzłowe w ramach floty: dopisywanie węzłów do rejestru, opróżnianie węzłów (`drain`) i ustawianie ról.

| Metoda | Efekt |
| ------ | ------ |
| `listNodes()` | Wszystkie węzły widniejące w rejestrze |
| `getNode({nodeId})` | Inspekcja pojedynczego węzła |
| `getSummary()` | Zagregowany stan zdrowia i liczby węzłów |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie węzła |
| `setRole({nodeId, role})` | Awansowanie lub degradacja roli węzła |
| `drainNode({nodeId})` | Opróżnienie węzła z obciążeń |

Odczyty (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`, natomiast mutacje (`registerNode`, `removeNode`, `setRole`, `drainNode`) wymagają roli `operator`. Harmonogram rejestruje lokalną aktywność (`liveness`) względem własnego wpisu w rejestrze.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy kondycji — uruchamia sprawdzenia HTTP / TCP / baz danych na żądanie.

| Metoda | Efekt |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda jednej aplikacji |
| `checkApps()` | Sonda wszystkich aplikacji |
| `checkInfrastructure()` | Sonda usług Postgres / Redis itp. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (`ingress`) należący do hosta.

| Metoda | Efekt |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers()` | Wszystkie obsługiwane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Pobranie końcówki logów jednego kontenera |
| `startContainer({container})` | Uruchomienie obsługiwanego kontenera |
| `stopContainer({container})` | Zatrzymanie obsługiwanego kontenera |
| `removeContainer({container})` | Usunięcie obsługiwanego kontenera |
| `reviewStack` | Inspekcja istniejącej infrastruktury stosu w celu jej zachowania bez uzgadniania stanu |
| `provisionStack` / `inspectHostServices` | Uzgodnienie lub inspekcja infrastruktury na hoście wykonawczym |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytywania wierszy poleceń, logów ani danych uwierzytelniających |
| `selectGatewayModule` | Weryfikacja i wybór sprawdzonego modułu Lua na zachowanej bramie podczas zatrzymania po stronie odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ruchu przychodzącego lub odczyt stanu skonfigurowanego i zaobserwowanego |
| `checkHostIngress` / `validateHostIngress` | Inspekcja proponowanej zmiany oraz walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie ruchu przychodzącego właściciela z kontrolą generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub cofnięcie przejęcia przy użyciu oczekiwanej generacji |
| `recoverHostIngress` | Odzyskanie przerwanej publikacji ruchu przychodzącego |

Użytkownicy z rolą `viewer` mogą odczytywać inwentarz oraz logi. Uruchamianie, zatrzymywanie i usuwanie kontenerów wymaga roli operatora lub administratora. Szczegóły połączeń, aprowizacja, inspekcja hosta oraz wybór bramy dopuszczają operatorów, administratorów oraz uwierzytelnione maszyny. Konfiguracja ruchu przychodzącego, wycofywanie przejęcia oraz odzyskiwanie wymagają roli `admin` lub `service_role`. Poświadczenie usługowe przyznaje dostęp wyłącznie do tych metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Efekt |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usunięcie poda |
| `getPodLogs({name, namespace?, tail?})` | Pobranie końcówki logów |
| `listDeployments({namespace?})` | Lista wdrożeń (`deployments`) |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Lista usług (`services`) |
| `execInPod({pod, command, namespace?})` | Uruchomienie polecenia w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie logów i ich strumieniowanie.

| Metoda | Efekt |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie logów |
| `getLogStats()` | Statystyki rozmiaru i rotacji logów w podziale na aplikacje |
| `getIngestionStats()` | Łączna liczba logów przyjętych i odrzuconych oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów od najstarszego (domyślnie 100) |

Polecenie `omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że pełnotekstowy filtr nosi nazwę `search`, a nie `grep`, natomiast `streamLogs` działa na zasadzie odpytywania (poll) — zwraca stronę kończącą się na chwili obecnej i nie utrzymuje otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić maszynę widniejącą w rejestrze, przejrzeć historię jej kondycji lub administrować jej oprogramowaniem. Kolejność operacji opisano w dokumencie [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Siatka i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (`admin`) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na paczkach (`bundle`) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie pasywnego etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Nadzorowane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm pasków dostępności (`uptime-bar`), z którego aplikacja webowa korzysta do rysowania zielonych, żółtych i czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI oraz lokalny serwer MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja użytkownika jest ponownie weryfikowana na granicy usługi. Mutacje muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Efekt |
| ------ | ------ |
| `createPipeline(definition)` | Zdefiniowanie potoku |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowe zastąpienie zweryfikowanej definicji z zachowaniem jej ID oraz historii uruchomień |
| `getPipeline({id})` | Odczyt jednego potoku, jego rewizji oraz możliwości warunkowej aktualizacji |
| `listPipelines()` | Lista wszystkich definicji zapisanych w rejestrze |
| `listWorkspace({project, stack?, limit?})` | Zwraca definicje oraz podsumowania historycznych uruchomień dla wybranego obszaru roboczego. Definicje używają bieżących celów, a uruchomienia korzystają z celów zapisanych w momencie dopuszczenia. |
| `deletePipeline({id})` | Usunięcie potoku |
| `prepareRun({runId, id, expectedRevision, params?})` | Trwałe zapisanie stabilnego żądania bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednokrotne przejęcie zweryfikowanego żądania lub odzyskanie istniejącego potwierdzenia |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuacja zweryfikowanego punktu kontrolnego z zachowaniem ukończonej pracy i zablokowaniem niepewnych efektów |
| `reconcileRun({runId})` | Inspekcja zdalnych potwierdzeń uruchomienia bez wysyłki, z zachowaniem zbieżności celu lub nieznanego wyniku |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowanie i uruchomienie w ramach tego samego kontraktu stabilnego identyfikatora `runId` |
| `cancelRun({runId})` | Żądanie anulowania i oczekiwanie na zakończenie obsługiwanego wykonania |
| `getRunStatus({runId})` | Status pojedynczego uruchomienia z ograniczonym wyjściem poszczególnych kroków i diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; wykluczają wyjścia kroków oraz parametry |

Zobacz [Automatyzacja Xec](./automation.md), aby poznać limity wykonania, przegląd rewizji, anulowanie oraz odzyskiwanie po awarii. Krok `kind: "release"` przenosi strukturę `PipelineReleaseTarget`: projekt widniejący w rejestrze, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany właściciel rezydujący dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób utrzymują zaobserwowane dowody instalacji i właściciela odrębnie od zapisanej definicji. Zobacz [przypięte kroki wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Metoda `refreshTopologyMetadata({ project, stack? })` jest dostępna wyłącznie dla roli `admin`: przechwytuje deklaracje startowe (bootstrap) w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca pole `refreshed` oraz przypisane do poszczególnych aplikacji błędy `failures`, zachowując w razie niepowodzenia poprzednie metadane. Operacje roli `viewer`, czyli `getTopology` i `getTopologyWorkspace`, raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia o pokryciu bez importowania kodu startowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja roli `viewer`. Porównuje zachowane skróty archiwów i rozmiary w bajtach z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej węzłowy odpowiednik, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza użytkowników z uprawnieniami odczytu oraz uwierzytelnione tożsamości usług klastra. Obie operacje działają wyłącznie w trybie tylko do odczytu, mają ograniczone zasoby i nie są wywoływane podczas odpytywania statusu. Zobacz [dowody wydań](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja roli `viewer`. Zwraca oznaczone znacznikami czasu wyniki sprawdzenia wymagań wstępnych, planowane zmiany oraz jawnie wskazany niezweryfikowany zakres bez alokowania zasobów ani importowania kodu startowego aplikacji. Zaimportowane nazwy konfiguracji rozwiązują się do tego samego zakresu środowiska uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżne żądania odczytu współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia sprawdzenia wydań, operacje na kontach, własność infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------ |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje projektu i topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Przestrzeń robocza celu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosu | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymanie i wznowienie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Trasowanie i przekazanie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczenie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracje i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Wdrożenie | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
jest dostępna wyłącznie dla roli `admin`. Bez podania `review` przygotowuje podgląd lokalnego przeładowania bramy w drzewie roboczym dla pojedynczej zmiany w pliku `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego repozytorium roboczego i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` zatwierdza dokładnie tę zmianę i zapisuje zdarzenie audytu `project.infrastructure.reload-gateway` bez zapisywania lokalnych ścieżek, zawartości plików ani obserwacji z workera.

`reviewGatewayPreparation` i `retryPublishedApplications` (obie wyłącznie dla roli `admin`)
koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu konfiguracji do bramy.
`reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni
selektor, obsługiwaną generację oraz dowód odrzucenia pod dzierżawą hosta, zwracając
`{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications`
wykonuje pojedynczą próbę dotyczącą wyłącznie zasobów statycznych bez ponownej instalacji aplikacji, zmiany
selektora ani przeładowania bramy.

`updateProject({ name, path })` zmienia zapisaną w rejestrze lokalizację, zachowując
nazwę projektu, historię wpisu w rejestrze, ustawienia włączonych stosów oraz przestrzeń nazw przestrzeni roboczej.
Nazwa końcowego katalogu w ścieżce nie oznacza żądania zmiany nazwy projektu. Przed
przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest wczytywana z
nowej ścieżki przy kolejnym uruchomieniu. Odrzucona ścieżka pozostawia wpis w rejestrze bez zmian.
Do aktualizacji należy używać niemutowalnego katalogu wydania; mutowalne dowiązanie symboliczne `current` może
w przeciwnym razie doprowadzić do rozbieżności między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli
`viewer`; `startStack`, `stopStack` oraz `resumeInstalledStack` wymagają roli `operator`; operacje CRUD na projektach
(`addProject`, `updateProject`, `removeProject`) oraz operacje CRUD na stosach
(`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one zamierzony stan docelowy,
a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` i
`stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły
tryb logiczny (`boolean`). Pominięcie wartości lub `false` usuwa kontenery stosu po zatrzymaniu aplikacji;
`true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby i `null` są
nieprawidłowe. Wybrany tryb wchodzi w skład skrótu przeglądu, planu węzła oraz podpisanego pozwolenia
klastra; jego zmiana unieważnia przegląd. Potwierdzenie zachowania infrastruktury zapisuje
`keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`.
Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania strony
i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne
uruchamianie aplikacji, tak samo jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonania
dostępnej wyłącznie dla administratora ani nie przyznaje roli `viewer` uprawnień do mutacji.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Działanie |
| ------ | --------- |
| `get({key})` | Odszyfruj i odczytaj jeden sekret |
| `set({key, value})` | Zaszyfruj i zapisz |
| `delete({key})` | Usuń |
| `list()` | Wypisz klucze (wartości ukryte) |

Zawsze wymaga roli `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Międzydemonowa synchronizacja stanu (komunikacja usługa-usługa, używana w
trybie klastra).

| Metoda | Działanie |
| ------ | --------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobierz oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuj oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytaj dowód z workera dla pierwotnego zgłoszenia. Obie metody ćwiczeń wymagają `service_role`. |
| `ackDrained({ids})` | Potwierdź, że wywołujący trwale przejął dane |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytaj ograniczoną stronę zachowanych metryk historycznych; rola `admin` lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicz zachowane dowody względem powiązanych z ładunkiem dowodów w bazie danych (wyłącznie tożsamość usługi) |

`drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzić pobraną partię danych lub rozliczyć dowody historyczne. Administratorzy kontrolują i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekaż `restore: true`, aby wykonać naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role z prawem odczytu w Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła master do pobierania
partii `drainBuffer` z każdego węzła slave. Węzeł master przyjmuje partię przed wywołaniem
`ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do momentu potwierdzenia.
Odrzucone wpisy pozostają w kolejce oczekujących. Trwale odrzucone wpisy są logowane jako
błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji sprawdź oczekujące wpisy, ostatnie
potwierdzenie, osiągalność węzła oraz logi sieci mesh.
Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getSnapshot({ fresh? }?)` | CPU, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon hosta. Świeży odczyt czeka na jedno współdzielone zebranie danych, gdy zapisana w pamięci podręcznej migawka straciła ważność. |

Aplikacja internetowa używa tej metody na potrzeby karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` zwraca statystyki przekaźnika uprawnionym czytelnikom oraz równorzędnym węzłom maszynowym na węźle master. Workery używają uwierzytelnionego protokołu `OmnitronSync` do replikacji logów i metryk. Kontroler potwierdza zatwierdzone dane. Zobacz [dowody replikacji](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery i samodzielne demony raportują swoje uczestnictwo. Zapisany do klastra kontroler dodatkowo raportuje swoją dzierżawę PostgreSQL.

| Metoda | Działanie |
| --- | --- |
| `getClusterState()` | Autorytet, powód, trwała epoka, aktualność dzierżawy, obserwowany lider oraz liczba węzłów równorzędnych |
| `stepDown()` | Zdegraduj lokalnie i zwolnij epokę tego kontrolera |
| `isLeader()` | Czy ten węzeł posiada potwierdzoną, aktualną dzierżawę |

Wszystkie odczyty wymagają roli `viewer`/`operator`/`admin` albo tożsamości usługi płaszczyzny sterowania.
Degradacja (`stepDown`) wymaga administratora. Dawne
anonimowe metody głosowania i sygnału heartbeat zostały usunięte. Obserwacja dzierżawy nie
stanowi bariery ochronnej (fence) dla zdalnych skutków; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Przyjmowanie i odpytywanie śladów rozproszonych.

| Metoda | Działanie |
| ------ | --------- |
| `ingestSpan(span)` | Prześlij pojedynczy span |
| `ingestBatch({spans})` | Prześlij wiele spanów |
| `getTrace({traceId})` | Pobierz jeden ślad |
| `queryTraces(filter)` | Filtruj według usługi / czasu trwania / statusu / zakresu czasu |
| `getServiceMap()` | Wyprowadzona topologia wywołań usług |

## Podsumowanie ról autoryzacji {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia + skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonanie, automatyzacja, SSH, wyłączanie, sekrety, zmiany ról |
| anonymous   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania/sesji |

Metody w tej samej usłudze mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`), działając na własnej tożsamości wywołującego
  — nie jest ograniczona do roli `admin`.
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

Ten sam kod działa również ze zdalnym demonem po zmianie adresu URL
(`tcp://server:9700`).

### Deklaracje startowe obsługujące wyłącznie żądania — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt startowy musi przyjmować żądania na przesuniętym offsecie portu, odkładając jednocześnie zadania w tle wywołujące efekty uboczne do momentu wyraźnej weryfikacji, wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)` z pakietu `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja ta odfiltrowuje moduły działające wyłącznie w tle bez portów nasłuchujących ani udostępnianej topologii, stosuje `spec.portOffset` oraz pieczętuje hooki cyklu życia, aby czytniki metadanych i zwykli właściciele procesów nie mogli przypadkowo uruchomić odroczonych workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez kontroli RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je wyłącznie za odpowiednim uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego połączenia RPC wybieraj wzorzec fire-and-forget (uruchom zadanie; odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Nadzorowane workery przechowują wpisy replikacji w swojej skrzynce nadawczej (outbox). Monitoruj dostarczanie za pośrednictwem węzła widniejącego w rejestrze oraz jego potwierdzeń utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** To wewnętrzny mechanizm komunikacji między demonami. Jego struktura może się zmieniać między wydaniami bez uprzedzenia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą użyć `previewTests`, aby przed rozpoczęciem budowania przejrzeć dobór testów dla wskazanej rewizji projektu. Wykonywanie budowania oraz stan artefaktów są oddzielone od historii wdrożeń. Szczegóły przepływu pracy opisano w sekcji [Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia metody `available` i `list`, obie ograniczone do administratorów.
Sprawdź dostępność, zanim zinterpretujesz pusty wynik jako dowód, że nie wykonano żadnej operacji. Dziennik audytu rejestruje, kto zażądał zmian w płaszczyźnie sterowania oraz jakie były ich rezultaty.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do konsoli](./access.md), aby poznać szczegóły transakcji, audytu i unieważniania sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Obszar roboczy SSH](./terminal.md), aby dowiedzieć się więcej o własności, weryfikacji hostów oraz ograniczonym binarnym I/O. Obie usługi są zapisane w rejestrze węzła głównego (master); nie są to interfejsy API do obsługi użytkowników aplikacji.


## Usługi obszaru roboczego plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | administrator + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi sieci mesh |

`OmnitronFiles` to interfejs API administratora dostępny wyłącznie na węźle głównym (master): `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają podania intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plików v1 wyłącznie od uwierzytelnionych równorzędnych usług płaszczyzny sterowania. Implementuje dostęp do systemu operacyjnego, prywatną przestrzeń roboczą (staging) oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zobacz [Obszar roboczy plików](./files.md).


Operacje zatrzymywania odbiorcy, wznawiania, routingu i przekazania (handoff) w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
`stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność oraz dopuszczenie przed zastosowaniem zmiany. Ich trwałe potwierdzenia są dostępne dla kontrolera po przerwaniu połączenia transportowego.

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` i model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń mapuje się bezpośrednio na jedną z opisanych tu metod
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych usług
