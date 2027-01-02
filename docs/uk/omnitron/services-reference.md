---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, що надаються демоном — імена, методи, ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# Довідник сервісів {#services-reference}

Знайдіть ідентифікатор сервісу та кількість публічних методів для [індексованого вихідного коду](../reference/api-index.mdx) нижче. Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може робити клієнт. Локальний адміністратор і зареєстрований вузол (peer) використовують різні сервіси для перевірки передавання потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши приклад шляху
на вашу окремо отриману робочу копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Рольове обмеження (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання control-plane (статус); локальний Unix-адміністратор (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (фактичні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія людини / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні підтвердження прочитання) + operator (зміна) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміна) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | читання viewer, інвентаризація operator та блокування розміщення (`drainNode`/`resumeNode`), офлайн-випуск admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графи та надсилають пропозиції кімнат. Адміністратори керують активаціями, доставками та підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє підтвердження контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передавання для перевірки вузла й підтвердження. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Інвентаризація та спостереження сховища для viewer, керування контейнерами для operator, допуск сховища control-plane, обмежені дії на хості та шлюзі |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | Інвентаризація viewer, операції з бандлами operator, відновлення admin, тренування, системні переходи та оновлення пар користувач-менеджер Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або специфічний для церемонії доказ. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія людини / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Читання viewer та перевірки зупинки; життєвий цикл operator, перевірки запуску й перевірки релізів; адміністратор керує реєстраціями, перевірками хоста/міграції/розміщення, локальними перезавантаженнями шлюзу, підготовленими міграціями релізів, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентаризація viewer, попередній перегляд тестів operator, журнали, збірка й атестація, очищення та перевизначення admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати operator, інструменти в межах кроку (turn-scoped) та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання control-plane, обмежене відновлення та тренувальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання) |

Участь у кластері доступна на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Рольове обмеження |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень адміністратором |

Також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Рольове обмеження |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає захищений ролями фасад метрик та імпортує сервіс стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Рольове обмеження |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | читання viewer/control-plane (включно з `getStorageStatus`); `flush` для operator/control-plane; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` та `ready`, 5 детальних методів вимагають доступу на читання control-plane |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він повідомляє про виявлену відкриту поверхню як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують форму `Omnitron<Subsystem>` у PascalCase без
суфікса версії. `Health@1.0.0` є винятком, і його не буде
перейменовано: цей ідентифікатор є власною версіонованою формою Netron, оголошеною
`@omnitron-dev/titan-health` для кожного застосунку, що імпортує цей
модуль, тож Omnitron не може його змінювати. Запитуйте його разом із
суфіксом.

## Що містить `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується з помилкою, демон записує в журнал наявні ідентифікатори.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поруч із власними сервісами демона.
Наявність імені в цьому списку не свідчить про те, що це сервіс демона, а його відсутність
на цій сторінці не свідчить про прогалину.

Запитуйте сервіси через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок роблять саме це під капотом. Типізовані клієнтські
інтерфейси для сервісів демона публікуються з
`@omnitron-dev/omnitron/dto/services` (зокрема `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
та інші); приватні внутрішні IPC-сервіси демона/guardian на виділених локальних
Unix-сокетах (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) не відкриваються на публічній шині демона.

## Огляд за сервісами {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Повні типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts` та у типах `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставлення для визначених оператором порогів (метрика перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий параметр `expectedRevision` захищає від одночасних змін) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` із необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId})` | Позначити як підтверджене (користувач, який підтвердив, визначається з автентифікованої сесії) |
| `getActiveAlerts({limit?, inboxFor?})` | Поточні активні, нерозв'язані сповіщення (передайте `inboxFor`, щоб спроєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти позначки прочитання вхідних сповіщень для конкретного користувача (`viewer`+) |
| `getSummary()` | Агреговані підрахунки (відкриті / підтверджені / розв'язані) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видавання JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Поновити строк дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Перелік власних активних сесій викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` і
`signOut` мають позначку `allowAnonymous` (обліковими даними є ідентифікатор сесії або токен). `getActiveSessions` і `changePassword` позначено як
`@Public({ auth: true })` — доступні будь-якому автентифікованому викликачу, що працює з власною ідентичністю (без обмеження правами адміністратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разове резервне копіювання однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зберегти `storage-objects` (із явно вказаним бакетом) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервну копію кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повне резервне копіювання, включно зі станом поза базами даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Фактичний бюджет передавання баз даних, результати виконання за розкладом, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Квитанції незавершених операцій резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Запитати скасування точної перевіреної ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені докази виконання після втрати володіння з боку бекенду; ніколи не повторює ефект операції |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нове резервне копіювання, зберігаючи невідомий результат і обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; кожна мутація потребує `admin`.

Ідентифікатор операції визначає одну спробу;
його повторне використання не запускає резервне копіювання чи відновлення знову. Прочитайте останню квитанцію
перед скасуванням або узгодженням: змінену ревізію буде відхилено. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
скасовує записи до бази даних, уже застосовані під час відновлення. Узгодження спостерігає за
зафіксованим ресурсом виконання; воно не може вивести успішність із відсутності процесу або
повторно відтворити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого суб'єкта
та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Дивіться
[перегляд невідомої резервної копії](./cli.md#backup-unknown-review), щоб дізнатися про допуск у режимах онлайн/офлайн
і вимогу щодо сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Сумісний доступ до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє виклик: використовуйте робочий процес розгортання релізу/стека |
| `rollback({app, deployedBy?})` | Відхиляє виклик до будь-якої мутації; оберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є доказом наявності артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів на рівні окремого застосунку не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ виконаного розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron через Docker та SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для
отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Видалити підписку, що належить поточному з'єднанню |
| `getStats()` | Кількість підписників |

Усі три методи допускають переглядачів. Публікація є внутрішньою для демона.

Типізовані константи каналів і корисні навантаження подій експортуються з
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — зокрема `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, а також типи `DaemonEvent<T>` та `EventChannel`):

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

Міжвузлові операції флоту: реєстрація вузлів, дренаж, призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Агрегований стан / лічильники |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Встановити заборону на розміщення ендпоїнтів (`{ success, drainRevision }`); запущені процеси продовжують працювати |
| `resumeNode({nodeId, drainRevision})` | Зняти заборону на розміщення, коли вузол має свіжий сигнал активності (`<= 30s`) і відповідну `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Зняти заборону на розміщення на офлайн-вузлі та позначити його як офлайн (`admin`) |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
оновлення інвентарю та заборони на розміщення (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
— `operator`; `releaseOfflineNode` потребує `admin`. Планувальник записує локальну активність (liveness) у межах власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки стану — виконує перевірки HTTP / TCP / БД за запитом.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар розгорнутої інфраструктури, керування контейнерами та ingress-маршрутизація під контролем хоста.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers({owner?}?)` | Усі керовані контейнери (необов'язковий фільтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Вивести останні рядки журналів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити наявну інфраструктуру стека для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитати вибрані юніти хоста без читання командних рядків, журналів або облікових даних |
| `selectGatewayModule` | Перевірити й обрати перевірений модуль Lua на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати володіння ingress або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевірками покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення, використовуючи очікуване покоління |
| `recoverHostIngress` | Відновити перервану публікацію ingress |
| `observeStorage` / `storageActivity` | Прочитати локальні запаси сховища, обмеження монтування (`readyDecline?`) та активні/призупинені пакетні резервування сховища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Перевірити, зарезервувати, надіслати та врегулювати обмежені пакетні квитки сховища контролера (`CONTROL_PLANE_ROLES`); підтримує `observedSettlement: true`, прив'язку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свіже врегулювання після запису `settleStorage({ ticket, outcome, snapshot?, recovery? })` та незатребуване вилучення через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Переглядачі можуть читати інвентар і журнали. Запуск, зупинення та видалення контейнерів
вимагають ролі оператора або адміністратора. Деталі підключення, розгортання інфраструктури, інспекція
хоста та вибір шлюзу доступні операторам, адміністраторам та автентифікованим
машинам. Налаштування ingress, відкіт перехоплення та відновлення вимагають `admin`
або `service_role`. Сервісні облікові дані надають доступ лише до тих методів, які їх допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Останні рядки журналу |
| `listDeployments({namespace?})` | Список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Плавний перезапуск |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується командами `omnitron k8s ...`. Кожен метод потребує прав `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до журналів і потокове передавання.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати журнали |
| `getLogStats()` | Розмір журналів і статистика ротації за застосунками |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Останні `tail` записів, спочатку найстаріші (за замовчуванням 100) |
| `readLocalLaunchLogs({handles, ...})` | Посторінкове читання локальних для отримувача рядків бази даних `logs` (`nodeId IS NULL`) для підтверджених дескрипторів і вікна запуску (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу,
що параметр повнотекстового фільтра — `search`, а не `grep`, а `streamLogs`
працює за принципом опитування — він повертає сторінку, що закінчується
поточним моментом, і не утримує підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевіряти зареєстровану машину, переглядати історію її стану або керувати її програмним забезпеченням. Порядок операцій наведено в розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентаризація | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Історичне відновлення (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Тренування доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивної стадії | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системна доставка й активація | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Оновлення пар user-manager (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (відкриває `preflightSelectionRevision` у `KernelRolloutTarget`) |

Містить механізм шкали безвідмовної роботи, який вебзастосунок
використовує для відображення зелених/жовтих/червоних смуг доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та оболонки, спільна для Console, CLI й локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні згенеровані стороною виклику ідентифікатори запусків використовують спільний контракт надійного виконання. Усі методи вимагають прав `admin`; людська сесія повторно перевіряється на межі сервісу. Мутації мають зафіксувати намір в аудиті до набрання чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити перевірене визначення, зберігаючи його ідентифікатор та історію запусків |
| `getPipeline({id, workspace?})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines(query?)` | Список зареєстрованих визначень (необов'язковий запит пагінації/фільтрації) |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраної робочої області. Визначення використовують свої поточні цілі, а запуски — цілі, зафіксовані під час прийняття. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Прийняти перевірений запит до виконання один раз або відновити наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити з перевіреної контрольної точки, зберігаючи виконану роботу та блокуючи невизначені ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без відправлення, зберігаючи збіжність цілі або невідомий результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати й запустити за тим самим контрактом стабільного ідентифікатора запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення керованого виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим покроковим виводом і діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не включають вивід кроків і параметри |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити пробне фізичне відновлення PostgreSQL та зафіксовані підтвердження |

Обмеження виконання, перевірка ревізій, скасування та відновлення після збоїв описані в розділі [Автоматизація Xec](./automation.md). Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту виробника та відносну до пакета скомпільовану точку входу. Перевірений резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережені відомості про встановлення та підтвердження власника окремо від збереженого визначення. Див. [кроки із закріпленим релізом](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованою пісочницею для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступна лише адміністратору: вона захоплює декларації початкового завантаження (bootstrap) в обмежених дочірніх процесах і зберігає останній успішний знімок. Вона повертає `refreshed` і `failures` для кожного застосунку, зберігаючи попередні метадані в разі помилки. Операції з правами `viewer` — `getTopology` і `getTopologyWorkspace` — повідомляють про джерело декларації, час захоплення та попередження щодо покриття без імпортування коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція з рівнем доступу `viewer`. Вона порівнює хеші та розміри в байтах збережених архівів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає читачів-людей і автентифіковані сервісні ідентичності кластера. Обидві операції працюють лише на читання, є обмеженими та відсутні в опитуванні стану. Див. [свідчення релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція з рівнем доступу `viewer`. Вона повертає перевірки передумов із мітками часу, заплановані зміни та явне неперевірене покриття без розгортання інфраструктури й без імпортування модулів початкового завантаження застосунку. Імпортовані імена конфігурацій розв’язуються в ту саму область виконання, що й Start; звіт зберігає публічні імена проєкту та стека. Одночасні запити на читання спільно використовують поточну перевірку, що виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, керування власністю інфраструктури та квитанції життєвого циклу для кожного вузла.

| Категорія методів | Методи |
| --------------- | ------- |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки та топологія проєкту | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Власність інфраструктури | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення на отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передача на отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` і `migrateRelease` (лише для адміністраторів) перевіряють і запускають підготовлені локальні міграції релізу на збережених прив’язках PostgreSQL із по-програмними журналами обліку (відхиляються методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (лише для адміністраторів) прив’язує одноразові лічильники спроб контролера для відновлюваної відправки релізу, `checkRelease`/`deployReviewedRelease` приймають `applicationChange` (`{ add }` або `{ returnOf }`) за `infrastructure: 'preserve'`, а `stackMaintenance` додатково підтримує перевірені дії обслуговування пар користувачів `'review' | 'hold' | 'verify' | 'release'` із параметром `userHold` (повертаючи `UserMaintenanceReceipt` і `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступна лише адміністратору. Без `review` вона формує попередній перегляд перезавантаження шлюзу з локального робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git відносно змонтованого робочого каталогу (checkout) та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передача `retainedStop` (UUID v4 у нижньому регістрі поточної завершеної зупинки `--keep-infrastructure` для вимкненого локального стека) перевіряє холодний шлюз робочого каталогу без запуску застосунків (`savedStart: null`, `launch: 'separate-review-required'`). Передача повернутого 64-символьного SHA-256-дайджесту `review` застосовує саме цей перехід і записує подію аудиту `project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо його передано), не фіксуючи локальні шляхи, вміст файлів чи спостереження воркерів.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидві доступні лише адміністратору) координують перевірене відновлення після відхиленого прямого завантаження шлюзу. `reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий селектор, покоління обслуговування та докази відмови під орендою хоста, повертаючи `{ gatewayReview }`. Передача `gatewayReview` у `retryPublishedApplications` виконує одну повторну спробу лише для статики без повторного встановлення застосунків, зміни селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування увімкнених стеків і простір імен робочого простору. Базове ім’я каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перед переміщенням проєкту до іншого каталогу релізу. Конфігурація буде перезавантажена з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Для оновлень використовуйте незмінний каталог релізу; інакше змінне символічне посилання `current` може призвести до розбіжності між визначеннями процесів і ідентифікаторами встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; CRUD-операції проєктів (`addProject`, `updateProject`, `removeProject`) та CRUD-операції стеків (`createStack`, `deleteStack`) — `admin`. Мутації цільової моделі (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і `stopStack({ project, stack, review?, keepInfrastructure? })` спільно використовують один і той самий суворий булевий режим. Якщо параметр опущено або задано `false`, контейнери стека видаляються після зупинки застосунків; якщо `true` — вони та право власності на них зберігаються. Рядки, числа та `null` є недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його перемикання робить перевірку недійсною. Підтверджена квитанція про збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` зберігає вибраний режим між перезавантаженнями сторінки та бекенду. Збереження залишає вибір релізу, але вимикає автоматичний запуск застосунків, так само як і повна зупинка. Воно не додає шляху виконання лише для адміністратора та не надає ролі `viewer` дозволу на зміну стану.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD для зашифрованих секретів.

| Метод | Дія |
| ------ | ------ |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Показати список ключів (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати й зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна, використовується в кластерному режимі).

| Метод | Дія |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати дані синхронізації, що очікують |
| `issueAlertDrill()` | Поставити в чергу на воркері позначений тестовий інцидент для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати дані воркера щодо початкового тікета. Обидва методи навчальної перевірки вимагають `service_role`. |
| `ackDrained({ids, receipt?})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісна ідентичність |
| `acknowledgeReconciliation({proofs})` | Узгодити збережені свідчення з прив’язаними до корисного навантаження доказами в базі даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтверджувати вивантажений пакет або узгоджувати історичні свідчення. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Перевірка є типовою поведінкою. Передайте `restore: true` для відновлення. Контролер прив’язує кожен пакет до його автентифікованого з’єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Виробнича реплікація використовує автентифіковане mesh-з’єднання майстра для отримання пакетів `drainBuffer` від кожного підпорядкованого вузла. Майстер приймає пакет перед викликом `ackDrained`; записи в черзі очікування залишаються доступними для повторної спроби до моменту підтвердження. Відхилені записи залишаються в очікуванні. Записи, остаточно відкинуті, журналюються як помилки й підтверджуються явно.

Під час діагностики реплікації перевіряйте записи в очікуванні, останнє підтвердження, доступність вузла та журнали mesh-мережі. Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Дія |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | ЦП хоста, пам’ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує на один спільний збір даних, коли кешований знімок застарів; передайте `{ fresh: true, section: 'disks' }`, щоб отримати легкий `DiskSnapshot`. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Дія |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляції для авторизованих читачів і машинних вузлів на головному вузлі |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID перегляду, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного перегляду, очищення вибраних таблиць та фіксація квитанції аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втрати відповіді підтвердження |

Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик; контролер підтверджує зафіксовані дані (див. [докази реплікації](./cluster.md)).

Операції скидання вимагають контролера PostgreSQL з увімкненим сховищем аудиту (воркери/підлеглі вузли та демони лише на SQLite відхиляють їх). Кожен перегляд прив'язаний до `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) викликача та ідентифікатора бази даних/таблиці (`oid` і `pg_relation_filenode`), стає недійсним через 120 секунд і витрачається до початку виконання операції в базі даних.

Спільні DTO та захисники типів часу виконання експортуються з `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`. Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) і [Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь у кластері. Зареєстрований контролер додатково звітує про свою оренду PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, стійка епоха, актуальність оренди, спостережуваний лідер і кількість вузлів-учасників |
| `stepDown()` | Локальне складання повноважень і звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або сервісної ідентичності площини керування. Складання повноважень вимагає прав адміністратора. Колишні анонімні методи голосування та сигналів активності було видалено. Спостереження за орендою не є бар'єром ізоляції для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити розподіленого трасування.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати пакет спанів |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрація за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Підсумок ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспектування лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл + масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, вимкнення, секрети, зміна ролей |
| анонімний   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть відрізнятися за необхідною роллю:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача
  (`@Public({ auth: true })`), працюючи з власною ідентичністю викликача
  — без обмеження лише для адміністратора.
- `OmnitronProject.listProjects` вимагає ролі viewer;
  `OmnitronProject.startStack` — operator; `OmnitronProject.deleteStack`
  — admin.

## Запити до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном після заміни URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні
допоміжні засоби площини керування, зокрема `isLostRpcAcknowledgement` (який розрізняє
неоднозначну втрату транспорту та підтверджене відхилення RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` і
`projectStarterOptions`.

### Оголошення початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження має приймати запити зі зміщенням порту,
відкладаючи фонові завдання з побічними ефектами до явної перевірки,
експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Він
відфільтровує суто фонові модулі без портів прослуховування або відкритої топології,
застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб читачі метаданих та
звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик методів, що змінюють стан, через публічну площину TCP без
  RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх
  лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з резервної
  копії) можуть тривати кілька хвилин — віддавайте перевагу патернам «запустити й забути»
  (запустіть виконання та опитуйте статус) замість тривалого утримання RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй вихідній черзі. Відстежуйте доставку через зареєстрований вузол і його квитанції збереження.
- **Ставлення до `OmnitronSync` як до публічного API.** Це внутрішній механізм зв'язку
  між демонами. Його структура може змінюватися між релізами без
  попередження.

## Сервіси релізів і аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` і
`deployments`. Оператори можуть використовувати `previewTests` для перевірки вибірки тестів на
запитаній ревізії проєкту перед початком збірки. `prune` (лише для адміністраторів) приймає
необов'язкову область `project`, захищає активні вибори стека (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а також докази воркерів або
споживачів) поряд з історією аудиту, відхиляє застаріле поле `apply: true` та вимагає
64-символьний шістнадцятковий дайджест `review`, повернутий його попереднім переглядом, перед видаленням артефактів. Виконання збірки та стан артефактів відокремлені від історії
розгортань. Опис робочого процесу див. у розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає `available` і `list`, обидва обмежені адміністраторами.
Перевіряйте доступність перед тим, як трактувати порожній результат як доказ того, що жодної
операції не відбулося. Журнал аудиту фіксує, хто запитував зміни площини керування
та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до Console](./access.md) щодо транзакцій, аудиту та відкликання сесій.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння, перевірки хостів та обмеженого бінарного введення-виведення. Обидва сервіси зареєстровані на головному вузлі; вони не є API для керування користувачами застосунків.

## Додаткові методи сервісів демона {#additional-daemon-service-methods}

| Сервіс | Публічні методи |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Сервіси файлового робочого простору {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Обмеження ролі |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована сервісна ідентичність мережі |

`OmnitronFiles` — це API адміністратора лише на головному вузлі: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode.invoke` працює на кожному вузлі та приймає типізований файловий протокол v1 лише від автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватне проміжне розміщення та квитанції стійкого запису. Це не проксі-сервер RPC для браузера чи застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення роботи, маршрутизації та передачі керування на вузлі-отримувачі в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють право власності та допуск перед застосуванням ефекту. Їхні стійкі
квитанції доступні контролеру після переривання транспорту.

`OmnitronProject` також координує переглянуті адитивні міграції PostgreSQL
за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегуючи ізоляцію
записувачів та стійке збереження результатів незалежному локальному
сервісу `OmnitronPreservedDataOwner` на Unix-сокеті отримувача (`serveMigrationDataOwner`
з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково
надає `markNotificationsRead` (і `inboxFor` у `notifications`) поряд з
`OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій прочитання приватної
скриньки вхідних сповіщень через Netron (`daemon.inbox_changed`). Мутації контейнерів у
`OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб
застаріла дія не могла вплинути на перестворений контейнер. Див.
[Переглянуті адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
