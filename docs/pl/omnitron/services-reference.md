---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Dokumentacja usług {#services-reference}

Sprawdź poniżej identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanego kodu źródłowego](../reference/api-index.mdx). Role, ograniczenia transportu oraz włączone moduły określają, jakie wywołania może wykonywać klient. Lokalny administrator oraz zarejestrowany peer korzystają z różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Zweryfikuj tę stronę ponownie z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
lokalną kopią kodu źródłowego Omni pozyskaną osobno:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Skrypt sprawdzający odczytuje każdą klasę usługi oraz jej własne metody `@Public` z demona i zaimportowanej usługi zdrowia Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ----------------------------- | ------ | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterujący i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (odczyt + własne potwierdzenia odczytu) + operator (modyfikacje) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszane (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacje) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Odczyty roli viewer, inwentarz operatora i wstrzymania rozmieszczania (`drainNode`/`resumeNode`), wydanie offline dla roli admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy podglądają grafy i zgłaszają propozycje pokoi. Administratorzy zarządzają aktywacjami, dostarczeniami i potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu dla sondy peera oraz potwierdzenia. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inwentarz i obserwacje pamięci masowej dla roli viewer, sterowanie kontenerami dla operatora, dopuszczanie pamięci masowej płaszczyzny sterowania, zastrzeżone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inwentarz dla roli viewer, operacje na pakietach dla operatora, naprawa, ćwiczenia i przejścia systemowe dla roli admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód specyficzny dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Odczyty i przeglądy dla roli viewer, uruchamianie/zatrzymywanie dla operatora, administrator zarządza rejestracjami, przeładowaniami lokalnej bramy, przygotowanymi migracjami wydań, przejrzanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz dla roli viewer, podgląd testów, logi, budowanie i atestacja dla operatora, czyszczenie i nadpisania dla roli admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoi operatora, narzędzia o zakresie tury i lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, zastrzeżona naprawa i operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (zbieranie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach i samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ----------------------------- | ------ | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszane — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia chronioną rolami fasadę metryk oraz importuje usługę zdrowia Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty roli viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operatora/płaszczyzny sterowania; `cleanup` oraz `evictApp` dla roli admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, które metody diagnostyczne konkretny demon udostępnia nieuwierzytelnionemu połączeniu. Zauważone narażenie jest raportowane jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa formatu `Omnitron<Subsystem>` w PascalCase bez
sufiksu wersji. Wyjątkiem jest `Health@1.0.0` i nie zostanie to
zmienione: jest to własna wersjonowana postać w Netron, deklarowana przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może jej zmienić. Odpytuj ją z uwzględnieniem
sufiksu.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon rejestruje posiadane identyfikatory.
Lista ta jest **nadzbiorem** tej strony: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie dowodzi, że jest to usługa demona, a jej brak
na tej stronie nie oznacza luki.

Odpytuj usługi poprzez standardowy mechanizm interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI oraz aplikacja webowa robią pod spodem dokładnie to samo. Typowane interfejsy
klienckie są publikowane z podścieżki `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); pozostałe usługi można odpytywać
bez typowania za pomocą `queryInterface(serviceId)`.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które można wywoływać bezpośrednio. Pełne typy
parametrów i wartości zwracanych znajdują się w `src/services/<name>.rpc-service.ts`
oraz w importowanych stamtąd typach `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów oraz ich dostarczanie dla progów zdefiniowanych przez operatora (metryka
przekracza wartość, aplikacja uległa awarii N razy itp.).

| Metoda | Działanie |
| ------ | --------- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Definiuje nową regułę |
| `updateRule({id, expectedRevision?, ...})` | Aktualizuje regułę (opcjonalne `expectedRevision` chroni przed współbieżnymi zmianami) |
| `deleteRule({id, expectedRevision?})` | Usuwa regułę (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznacza jako potwierdzony |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby wyliczyć stan odczytu dla użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisuje potwierdzenia odczytu skrzynki alertów dla użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze liczby (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wydawanie tokenów JWT.

| Metoda | Działanie |
| ------ | --------- |
| `signIn(credentials)` | Rozpoczyna sesję; zwraca token JWT + identyfikator sesji |
| `validateToken({token})` | Weryfikuje token JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikuje identyfikator sesji |
| `refreshSession({sessionId})` | Odnawia czas wygaśnięcia sesji |
| `signOut({sessionId})` | Kończy sesję |
| `getActiveSessions()` | Zwraca listę własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają wszystkie flagę `allowAnonymous` (identyfikator sesji / token stanowi
poświadczenie). `getActiveSessions` oraz `changePassword` są oznaczone jako
`@Public({ auth: true })` — dostępne dla dowolnego uwierzytelnionego wywołującego, działającego na
własnej tożsamości (bez wymogu roli administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Kopie zapasowe baz danych, przywracanie, harmonogramowanie.

| Metoda | Działanie |
| ------ | --------- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zapisuje `storage-objects` (jawny bucket) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Tworzy kopię zapasową każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza baz danych |
| `listBackups({database?})` | Zwraca listę dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywraca z kopii zapasowej |
| `deleteBackup({backupId})` | Usuwa plik kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguruje cykliczne kopie zapasowe |
| `getSchedule({database})` | Odczytuje bieżący harmonogram |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, kolejne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usuwa harmonogram |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym przejrzane nieznane kopie zapasowe |
| `getOperation({id})` | Odczytuje zachowane potwierdzenie operacji lub `null`, gdy go brak |
| `cancelOperation({id, revision})` | Zgłasza anulowanie dokładnie przejrzanej rewizji operacji |
| `reconcileOperation({id, revision})` | Bada zachowane ślady wykonania po utracie własności po stronie backendu; nigdy nie odtwarza efektu ponownie |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisuje decyzję administratora o zezwoleniu na nową kopię zapasową przy zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Odczyty (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda mutacja wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
ponowne jego użycie nie wykonuje kopii zapasowej ani przywracania po raz drugi. Odczytaj najnowsze potwierdzenie
przed anulowaniem lub uzgodnieniem: zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki zakończenie nie jest potwierdzone, i nie
cofa zapisów w bazie danych już zastosowanych przez przywracanie. Uzgodnienie obserwuje
zarejestrowany zasób wykonania; nie może wywnioskować powodzenia z braku procesu ani
ponownie odtworzyć niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
oraz dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania online/offline
oraz wymaganie zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodnościowy do starszych rekordów operacji na poziomie pojedynczych aplikacji.

| Metoda | Działanie |
| ------ | --------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca wywołanie: użyj przepływu pracy wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca wywołanie przed jakąkolwiek mutacją; wybierz poprzednie wydanie w przepływie pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktu |
| `listDeployableApps()` | Pusta lista: nie zainstalowano żadnego wykonawcy artefaktów dla pojedynczych aplikacji |

Historyczne etykiety strategii przechowuje się wyłącznie jako zapisane zlecenia, a nie dowód przeprowadzonego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i SSH.

| Metoda | Działanie |
| ------ | --------- |
| `discoverContainers()` | Skanuj lokalny Docker |
| `discoverNodes({hosts})` | Przeskanuj podane hosty przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń oparta na Netron. Aplikacja webowa subskrybuje ją, aby
otrzymywać aktualizacje interfejsu na żywo.

| Metoda | Działanie |
| ------ | --------- |
| `subscribe({channels, ...})` | Zarejestruj subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usuń subskrypcję należącą do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają obserwatorów. Publikacja odbywa się wewnętrznie w demonie.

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

Operacje na flocie między węzłami: rejestracja węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Działanie |
| ------ | --------- |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Sprawdź jeden węzeł |
| `getSummary()` | Zbiorczy stan / liczby |
| `registerNode(registration)` | Dodaj węzeł do floty |
| `removeNode({nodeId})` | Usuń |
| `setRole({nodeId, role})` | Awansuj / zdegraduj węzeł |
| `drainNode({nodeId})` | Nałóż wstrzymanie umieszczania punktów końcowych (`{ success, drainRevision }`); działające procesy pozostają uruchomione |
| `resumeNode({nodeId, drainRevision})` | Usuń wstrzymanie umieszczania, gdy węzeł ma świeży sygnał heartbeat (`<= 30s`) i pasujące `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Usuń wstrzymanie umieszczania w węźle offline i oznacz go jako offline (`admin`) |

Operacje odczytu (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
aktualizacje inwentarza oraz wstrzymania umieszczania (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
wymagają roli `operator`; `releaseOfflineNode` wymaga roli `admin`. Harmonogram rejestruje lokalną żywotność (liveness) względem własnej rejestracji.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy kondycji — uruchamiają na żądanie testy HTTP / TCP / DB.

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Przetestuj jedną aplikację |
| `checkApps()` | Przetestuj każdą aplikację |
| `checkInfrastructure()` | Przetestuj Postgresa / Redisa / itp. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz aprowizowanej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (ingress) zarządzany przez hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Pobierz końcówkę logów jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchom zarządzany kontener (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Zatrzymaj zarządzany kontener (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usuń zarządzany kontener (`ManagedContainerTarget`) |
| `reviewStack` | Sprawdź istniejącą infrastrukturę stosu pod kątem zachowania bez jej uzgadniania |
| `provisionStack` / `inspectHostServices` | Uzgodnij lub sprawdź infrastrukturę na hoście wykonawczym |
| `observeHostStartup` | Odpytuj wybrane jednostki hosta bez odczytu linii poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Zweryfikuj i wybierz zweryfikowany moduł Lua w zachowanej bramce przy zatrzymaniu odbiorcy |
| `configureHostIngress` / `getHostIngress` | Skonfiguruj własność ruchu przychodzącego lub odczytaj stan skonfigurowany/obserwowany |
| `checkHostIngress` / `validateHostIngress` | Sprawdź proponowaną zmianę i zweryfikuj dane wejściowe publikacji |
| `applyHostIngress` / `removeHostIngress` | Opublikuj lub usuń ruch przychodzący właściciela z kontrolą generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywróć właściciela lub wycofaj przejęcie, używając oczekiwanej generacji |
| `recoverHostIngress` | Odzyskaj przerwaną publikację ruchu przychodzącego |
| `observeStorage` / `storageActivity` | Odczytaj lokalne marginesy pamięci masowej, limity montowania oraz aktywne/wstrzymane rezerwacje wsadowe pamięci masowej (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Sprawdzaj, rezerwuj, przesyłaj i rozliczaj ograniczone bilety wsadowe pamięci masowej kontrolera (`CONTROL_PLANE_ROLES`); obsługuje `observedSettlement: true` w `StorageBatch`/`StorageReservation` oraz świeże rozliczenie po zapisie przez `settleStorage({ ticket, outcome, snapshot? })` |

Obserwatorzy mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie oraz usuwanie kontenerów
wymaga roli operatora lub administratora. Szczegóły połączenia, aprowizacja, inspekcja
hosta i wybór bramki dopuszczają operatorów, administratorów oraz uwierzytelnione
maszyny. Konfiguracja ruchu przychodzącego, wycofanie przejęcia i odzyskiwanie wymagają roli `admin`
lub `service_role`. Poświadczenie usługi daje dostęp wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetesem.

| Metoda | Działanie |
| ------ | --------- |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usuń poda |
| `getPodLogs({name, namespace?, tail?})` | Pobierz końcówkę logów |
| `listDeployments({namespace?})` | Lista wdrożeń (deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Skaluj |
| `restartDeployment({name, namespace?})` | Restart kroczący (rolling restart) |
| `listServices({namespace?})` | Lista usług |
| `execInPod({pod, command, namespace?})` | Uruchom polecenie w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie logów + strumieniowanie.

| Metoda | Działanie |
| ------ | --------- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruj logi |
| `getLogStats()` | Statystyki rozmiaru i rotacji logów dla aplikacji |
| `getIngestionStats()` | Sumy przyjętych / odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({app, ...})` | Odczytaj lokalne pliki uruchomieniowe stdout/stderr (`service_role`) |

Polecenie `omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtr pełnotekstowy to `search`, a nie `grep`, natomiast `streamLogs` działa
w trybie odpytywania (poll) — zwraca stronę kończącą się w bieżącej chwili i nie utrzymuje
otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć jej historię kondycji lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w sekcji [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------ |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Siatka mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie pasywnego etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm paska dostępności (uptime-bar), którego aplikacja webowa używa do rysowania
zielonych/żółtych/czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI oraz lokalny serwer MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja użytkownika jest ponownie walidowana na granicy usługi. Mutacje muszą zapisać intencję audytową przed wywołaniem efektu.

| Metoda | Działanie |
| ------ | --------- |
| `createPipeline(definition)` | Zdefiniuj potok |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowo zastąp zweryfikowaną definicję, zachowując jej ID oraz historię uruchomień |
| `getPipeline({id})` | Odczytaj jeden potok, jego rewizję oraz możliwość warunkowej aktualizacji |
| `listPipelines()` | Wylistuj wszystkie zarejestrowane definicje |
| `listWorkspace({project, stack?, limit?})` | Zwróć definicje oraz podsumowania historycznych uruchomień dla wybranego obszaru roboczego. Definicje korzystają ze swoich bieżących celów, a uruchomienia z celów zapisanych w momencie przyjęcia. |
| `deletePipeline({id})` | Usuń potok |
| `prepareRun({runId, id, expectedRevision, params?})` | Zapisz stabilne żądanie bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Przejmij zweryfikowane żądanie jednokrotnie lub odzyskaj jego istniejące potwierdzenie |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuuj od zweryfikowanego punktu kontrolnego, zachowując ukończone prace i blokując niepewne efekty |
| `reconcileRun({runId})` | Sprawdź zdalne potwierdzenia uruchomienia bez wysyłania zadania, zachowując zbieżność celu lub nieznany wynik |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotuj i uruchom przez ten sam kontrakt stabilnego identyfikatora uruchomienia |
| `cancelRun({runId})` | Zażądaj anulowania i poczekaj na posiadane wykonanie |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonym wyjściem i diagnostyką dla poszczególnych kroków |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; wykluczają wyjście kroków i parametry |
| `inspectPhysicalRestore({project, stack, ...})` | Sprawdź próbę fizycznego odtworzenia PostgreSQL oraz zapisane dowody |

Zobacz [Automatyzacja Xec](./automation.md), aby poznać limity wykonania, przegląd rewizji, anulowanie i odzyskiwanie po awarii. Krok `kind: "release"` zawiera `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz względny względem pakietu skompilowany punkt wejścia. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób utrzymują zaobserwowane dowody instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz [przypięte kroki wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Metoda `refreshTopologyMetadata({ project, stack? })` jest dostępna wyłącznie dla administratora: przechwytuje deklaracje startowe w ograniczonych procesach potomnych i trwale zapisuje ostatnią udaną migawkę. Zwraca pole `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w razie niepowodzenia. Operacje `getTopology` oraz `getTopologyWorkspace` dostępne dla roli `viewer` raportują źródło deklaracji, czas przechwycenia i ostrzeżenia o pokryciu bez importowania kodu startowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

Metoda `inspectInstalledArtifacts({ project, stack })` jest jawną operacją dla roli `viewer`. Porównuje zachowane skróty archiwów i rozmiary w bajtach z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na węźle, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno użytkowników przeglądających dane, jak i uwierzytelnione tożsamości usług klastra. Obie metody działają wyłącznie w trybie odczytu, są ograniczone zasobowo i nie są wywoływane podczas odpytywania o status. Zobacz [ewidencję wydań](./releases.md#understand-what-is-built-and-what-is-running).

Metoda `diagnoseStack({ project, stack })` jest operacją dla roli `viewer`. Zwraca opatrzone znacznikiem czasu wyniki sprawdzeń wymagań wstępnych, planowane zmiany oraz jawnie oznaczone niezweryfikowane obszary bez tworzenia zasobów ani importowania konfiguracji startowych aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu środowiska uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia operacje weryfikacji wydań, operacje na kontach, zarządzanie własnością infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------- |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje projektu i topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowa przestrzeń robocza | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymanie i wznowienie po stronie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Trasowanie i przekazanie po stronie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczanie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Metody `reviewReleaseMigrations` oraz `migrateRelease` (wyłącznie dla administratora) przeglądają i uruchamiają przygotowane lokalne migracje wydań względem zachowanych powiązań PostgreSQL z osobnymi rejestrami dla każdego programu (odrzucanymi przez `reviewStackMigrations`/`migrateStack`/`getStackMigration`). Metoda `dispatchReviewedRelease` (wyłącznie dla administratora) wiąże jednorazowe liczniki prób kontrolera na potrzeby wznawialnej dystrybucji wydań, natomiast `checkRelease`/`deployReviewedRelease` akceptują parametr `applicationChange` (`{ add }` lub `{ returnOf }`) w trybie `infrastructure: 'preserve'`.

Metoda `reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` jest dostępna wyłącznie dla administratora. Bez parametru `review` wyświetla podgląd przeładowania bramy lokalnego drzewa roboczego dla pojedynczej zmiany `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego katalogu roboczego i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie `retainedStop` (zapisanego małymi literami UUID w wersji 4 dla bieżącego ukończonego zatrzymania `--keep-infrastructure` na wyłączonym stosie lokalnym) weryfikuje bramę nieuruchomionego katalogu roboczego bez startowania aplikacji (`savedStart: null`, `launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` wykonuje dokładnie to przejście i rejestruje zdarzenie audytowe `project.infrastructure.reload-gateway` (wraz z `retainedStop`, jeśli został podany) bez zapisywania ścieżek lokalnych, zawartości plików ani obserwacji z węzłów roboczych.

Metody `reviewGatewayPreparation` oraz `retryPublishedApplications` (obie wyłącznie dla administratora) koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu konfiguracji bramy. `reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni selektor, serwującą generację oraz dowody odrzucenia w ramach dzierżawy hosta, zwracając `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych, bez ponownej instalacji aplikacji, zmiany selektora ani przeładowywania bramy.

Metoda `updateProject({ name, path })` zmienia zapisaną lokalizację przy zachowaniu nazwy projektu, historii wpisu w rejestrze, ustawień włączonych stosów oraz przestrzeni nazw przestrzeni roboczej. Nazwa bazowa katalogu nie jest traktowana jako żądanie zmiany nazwy. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest wczytywana ponownie z nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia wpis projektu bez zmian. Do aktualizacji należy używać niezmiennego katalogu wydania; w przeciwnym razie modyfikowalne dowiązanie symboliczne `current` może doprowadzić do rozbieżności między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` i `resumeInstalledStack` wymagają roli `operator`; operacje CRUD na projektach (`addProject`, `updateProject`, `removeProject`) oraz stosach (`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Zapisują one docelową intencję, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

Metody `reviewStackStop({ project, stack, keepInfrastructure? })` oraz `stopStack({ project, stack, review?, keepInfrastructure? })` korzystają z tego samego ścisłego trybu logicznego. Pominięcie parametru lub wartość `false` usuwa kontenery stosu po zatrzymaniu aplikacji; `true` zachowuje je wraz z ich własnością. Łańcuchy znaków, liczby oraz `null` są nieprawidłowe. Tryb ten stanowi część skrótu przeglądu, planu węzła oraz podpisanego zezwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzenie zachowania infrastruktury zapisuje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb między przeładowaniami strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne uruchamianie aplikacji, tak samo jak pełne zatrzymanie. Nie dodaje ścieżki wykonania przeznaczonej wyłącznie dla administratora ani nie nadaje roli `viewer` uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na szyfrowanych sekretach.

| Metoda | Działanie |
| ------ | --------- |
| `get({key})` | Odszyfrowanie i odczyt pojedynczego sekretu |
| `set({key, value})` | Zaszyfrowanie i zapisanie |
| `delete({key})` | Usunięcie |
| `list()` | Wylistowanie kluczy (wartości pozostają ukryte) |
| `generate({key, bytes?, encoding?})` | Wygenerowanie i zapisanie losowego sekretu bez zwracania jego postaci jawnej |
| `copy({from, to})` | Skopiowanie sekretu między kluczami sejfu bez ujawniania jego postaci jawnej |

Zawsze chronione wymogiem roli `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (komunikacja usługa–usługa, używana w trybie klastrowym).

| Metoda | Działanie |
| ------ | --------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobranie oczekujących danych synchronizacji |
| `issueAlertDrill()` | Zakolejkowanie oznaczonego incydentu testowego na węźle roboczym dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczyt materiału dowodowego z węzła roboczego dla oryginalnego zgłoszenia. Obie metody testowe wymagają roli `service_role`. |
| `ackDrained({ids})` | Potwierdzenie danych, które wywołujący trwale przejął |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczyt ograniczonej strony zachowanych metryk historycznych; wymagany administrator lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozliczenie zachowanych dowodów względem powiązanych z ładunkiem dowodów bazodanowych (wyłącznie tożsamość usługi) |

Metody `drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzić pobraną partię lub rozliczyć historyczne dowody. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja; w celu naprawy należy przekazać `restore: true`. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Konsoli oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie siatki węzła głównego do pobierania partii `drainBuffer` z każdego węzła podrzędnego. Węzeł główny przetwarza partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do momentu potwierdzenia. Odrzucone wpisy pozostają w stanie oczekiwania. Trwale odrzucone wpisy są rejestrowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji należy sprawdzić oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzła oraz logi siatki. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getSnapshot({ fresh?, section? }?)` | Procesor, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon na hoście. Świeży odczyt oczekuje na jedno wspólne zebranie danych, gdy migawka w pamięci podręcznej straci ważność; przekaż `{ fresh: true, section: 'disks' }`, aby uzyskać lekki obiekt `DiskSnapshot`. |

Aplikacja webowa wykorzystuje to na karcie informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Efekt |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekaźnika dla uprawnionych czytelników i węzłów maszynowych w węźle głównym |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów tabel objętych operacją (`TelemetryResetPreview`) oraz wydanie jednorazowego UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel (`TRUNCATE`) i zatwierdzenie potwierdzenia audytowego `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utraconej odpowiedzi potwierdzającej |

Procesy robocze korzystają z uwierzytelnionego protokołu `OmnitronSync` do replikacji logów i metryk; kontroler potwierdza zatwierdzone dane (zobacz [dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu (procesy robocze/podrzędne oraz demony oparte wyłącznie na SQLite je odrzucają). Każdy przegląd jest powiązany z `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) wywołującego oraz tożsamością bazy/tabeli (`oid` i `pg_relation_filenode`), wygasa po 120 sekundach i zostaje zużyty przed rozpoczęciem wykonywania operacji w bazie danych.

Współdzielone obiekty DTO i strażniki typów czasu wykonania są eksportowane z `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`. Zobacz [`omnitron telemetry reset`](./cli.md#telemetry-reset) oraz [Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, procesy robocze oraz samodzielne demony raportują swój udział w klastrze. Kontroler włączony do klastra zgłasza dodatkowo swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Uprawnienia, przyczyna, trwała epoka, aktualność dzierżawy, obserwowany lider oraz liczba węzłów partnerskich |
| `stepDown()` | Lokalna degradacja roli i zwolnienie epoki tego kontrolera |
| `isLeader()` | Informacja, czy ten węzeł posiada potwierdzoną, aktualną dzierżawę |

Wszystkie odczyty wymagają roli viewer/operator/admin lub tożsamości usługi płaszczyzny sterowania. Ustąpienie z roli lidera wymaga uprawnień administratora. Dawne anonimowe metody głosowania i sygnału życia (heartbeat) zostały usunięte. Obserwacja dzierżawy nie stanowi blokady (fence) dla efektów zdalnych; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Pobieranie i odpytywanie rozproszonych śladów (traces).

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Wysłanie pojedynczego spana |
| `ingestBatch({spans})` | Wysłanie paczki spanów |
| `getTrace({traceId})` | Pobranie jednego śladu |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / przedziału czasu |
| `getServiceMap()` | Wyznaczona topologia wywołań usług |

## Podsumowanie ról autoryzacji {#auth-role-recap}

| Rola | Członkowie | Typowe możliwości |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Inspekcja tylko do odczytu |
| `operator` | `operator`, `admin` | Cykl życia + skalowanie |
| `admin` | tylko `admin` | Dowolne wykonywanie poleceń, automatyzacja, SSH, zamykanie demona, sekrety, zmiany ról |
| anonymous | każdy z dostępem do gniazda | `ping` oraz publiczne punkty końcowe logowania i sesji |

Metody w ramach tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa; `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego (`@Public({ auth: true })`), działając na własnej tożsamości wywołującego — bez ograniczenia do administratora.
- `OmnitronProject.listProjects` wymaga roli `viewer`; `OmnitronProject.startStack` wymaga roli `operator`; `OmnitronProject.deleteStack` wymaga roli `admin`.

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

Ten sam kod działa ze zdalnym demonem po zmianie adresu URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` eksportuje również współdzielone funkcje pomocnicze płaszczyzny sterowania, w tym `isLostRpcAcknowledgement` (odróżniającą niejednoznaczną utratę transportu od potwierdzonego odrzucenia RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz `projectStarterOptions`.

### Deklaracje startowe wyłącznie do obsługi żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt startowy musi przyjmować żądania na przesuniętym offsecie portu, odkładając jednocześnie zadania w tle wywołujące efekty uboczne do czasu jawnej weryfikacji, wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)` z `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Odfiltrowuje ona moduły działające wyłącznie w tle bez portów nasłuchujących ani udostępnionej topologii, stosuje `spec.portOffset` oraz zabezpiecza punkty zaczepienia cyklu życia, aby czytniki metadanych i zwykli właściciele procesów nie mogli przypadkowo uruchomić odroczonych procesów roboczych.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je wyłącznie za odpowiednim uwierzytelnieniem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego wywołania RPC preferuj wzorce fire-and-forget (uruchom zadanie i odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane procesy robocze przechowują wpisy replikacji w swojej kolejce wychodzącej (outbox). Monitoruj dostarczanie za pośrednictwem zarejestrowanego węzła oraz jego potwierdzeń utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** To wewnętrzny mechanizm komunikacji między demonami. Jego kształt może ulec zmianie między wydaniami bez uprzedzenia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz `deployments`. Operatorzy mogą użyć `previewTests`, aby przed rozpoczęciem budowania sprawdzić wybór testów dla żądanej rewizji projektu. Metoda `prune` (tylko dla administratora) przyjmuje opcjonalny zakres `project`, chroni aktywne wybory stosu (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody procesów roboczych lub konsumentów) wraz z historią audytu, odrzuca starsze pole `apply: true` i przed usunięciem artefaktów wymaga 64-znakowego skrótu szesnastkowego `review` zwróconego przez jej podgląd. Wykonywanie budowania i stan artefaktów są oddzielone od historii wdrożeń. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać cały przepływ pracy.

`OmnitronAudit` udostępnia metody `available` oraz `list` — obie ograniczone do administratorów. Sprawdź dostępność przed zinterpretowaniem pustego wyniku jako dowodu, że żadna operacja nie miała miejsca. Dziennik audytu rejestruje, kto żądał zmian w płaszczyźnie sterowania oraz jakie były ich rezultaty.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do konsoli](./access.md), aby uzyskać informacje o transakcjach, audycie i unieważnianiu sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby poznać szczegóły dotyczące własności, weryfikacji hosta i ograniczonego binarnego I/O. Obie usługi są rejestrowane na węźle głównym; nie służą one jako interfejsy API do obsługi kont w aplikacjach.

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w siatce (mesh) |

`OmnitronFiles` to administracyjne API dostępne wyłącznie w węźle głównym: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają podania intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plików v1 wyłącznie dla uwierzytelnionych węzłów usług płaszczyzny sterowania. Implementuje dostęp na poziomie systemu operacyjnego, prywatną strefę przejściową (staging) oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarek ani aplikacji. Zobacz [Przestrzeń robocza plików](./files.md).


Operacje zatrzymania, wznowienia, trasowania i przekazania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe. `stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora. Węzły weryfikują własność i dopuszczenie przed zastosowaniem efektu. Ich trwałe potwierdzenia są dostępne dla kontrolera po przerwaniu transportu.

`OmnitronProject` koordynuje również poddane przeglądowi addytywne migracje PostgreSQL za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegując blokowanie zapisujących (writer fencing) oraz trwałe zapisywanie wyników do niezależnej lokalnej usługi odbiorcy `OmnitronPreservedDataOwner` na gnieździe Uniksowym (`serveMigrationDataOwner` z `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` udostępnia dodatkowo `markNotificationsRead` (oraz `inboxFor` w `notifications`) obok `OmnitronAlerts.markNotificationsRead`, aby synchronizować potwierdzenia odczytu prywatnej skrzynki odbiorczej przez Netron (`daemon.inbox_changed`). Mutacje kontenerów w `OmnitronInfra` akceptują `ManagedContainerTarget` (`expectedContainerId`), dzięki czemu nieaktualna akcja nie może zadziałać na odtworzonym kontenerze. Zobacz [Przeglądane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` + model autoryzacji
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odwzorowuje się bezpośrednio na pojedynczą metodę z tej dokumentacji
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych usług
