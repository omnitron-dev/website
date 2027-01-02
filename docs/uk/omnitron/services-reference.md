---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон — назви, методи та ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Довідник сервісів {#services-reference}

Нижче наведено ідентифікатори сервісів і кількість публічних методів для [проіндексованих вихідних файлів](../reference/api-index.mdx). Ролі, транспортні обмеження та увімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол-учасник використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях
на окремо отриману локальну копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Дивіться
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий індекс {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типове) |
| ---- | ------------------------------ | ------ | ---------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання контрольної площини (статус); локальний Unix-адміністратор (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (фактичні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія користувача / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні підтвердження прочитання) + operator (зміна) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміна) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Читання для viewer, інвентаризація та блокування розміщення для operator (`drainNode`/`resumeNode`), виведення з експлуатації в офлайні для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графи та надсилають пропозиції кімнат. Адміністратори керують активаціями, доставками та підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє підтвердження отримання контролером-отримувачем. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для перевірки вузла-учасника і підтвердження отримання. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Інвентаризація та спостереження за сховищем для viewer, керування контейнерами для operator, допуск сховища в контрольній площині, захисти відхилення/відновлення та підтвердження фіксації, обмежені дії хоста та шлюзу |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Інвентаризація для viewer, операції з пакетами для operator, відновлення для admin, навчання, початкове встановлення на чистий Linux, переходи системи, повторна валідація підготовки та оновлення пар користувач-менеджер Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або специфічний для церемонії доказ. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія користувача / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Читання та перевірки зупинки для viewer; життєвий цикл, перевірки запуску та релізу для operator; адміністратор керує реєстраціями, перевірками хоста/міграції/розміщення, локальними перезавантаженнями шлюзу, підготовленими міграціями релізу, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентаризація для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати для operator, інструменти в межах кроку та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання контрольної площини, обмежене відновлення та навчальні операції лише для машинних клієнтів |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (надсилання даних) |

Участь у кластері доступна на контролерах, воркерах та автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------------------ | ------ | ------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень адміністратора |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | --------------------- | ------ | ------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає фасад метрик, захищений ролями, та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | --------------------- | ------ | ------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer/контрольної площини (включно з `getStorageStatus`); `flush` для operator/контрольної площини; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` і `ready`, 5 детальних методів потребують доступу на читання до контрольної площини |

`OmnitronMetrics` потребує авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Виявлену поверхню доступу він відображає як `auth.anonymous-surface`.

## Конвенція іменування {#naming-convention}

Більшість ідентифікаторів сервісів мають форму PascalCase `Omnitron<Subsystem>` без
суфікса версії. Винятком є `Health@1.0.0`, і його не планується
перейменовувати: цей ідентифікатор є власною версійованою формою Netron, оголошеною в
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тому Omnitron не може його змінити. Виконуйте запити до нього із зазначенням
суфікса.

## Що містить `availableServices` {#what-availableservices-lists}

Коли `query_interface` завершується з помилкою, демон записує в журнал наявні ідентифікатори.
Цей список є **надмножиною** наведеного на цій сторінці: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність назви в цьому списку не свідчить про те, що це сервіс демона, а її відсутність
на цій сторінці не означає прогалину.

Виконуйте запити до сервісів через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Саме так під капотом працюють CLI та вебзастосунок. Типізовані клієнтські
інтерфейси для сервісів демона опубліковані в
`@omnitron-dev/omnitron/dto/services` (включно з `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
та іншими); приватні внутрішні IPC-сервіси демона/охоронця на виділених локальних
Unix-сокетах (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) не відкриваються на публічній шині демона.

## Підсумок за сервісами {#per-service-summary}

Кожен підрозділ містить перелік методів, які ви можете викликати безпосередньо. Повні типи параметрів і значень, що повертаються, наведено у `src/services/<name>.rpc-service.ts` та в типах `src/shared/dto/`, які цей файл імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для визначених оператором порогів (метрика перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від одночасних змін) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` з необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId})` | Позначити як підтверджене (особа, яка підтверджує, визначається з автентифікованої сесії) |
| `getActiveAlerts({limit?, inboxFor?})` | Активні нерозв'язані сповіщення, що зараз спрацьовують (передайте `inboxFor`, щоб спроєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти позначки прочитання вхідних сповіщень для конкретного користувача (`viewer`+) |
| `getSummary()` | Агрегована кількість (відкриті / підтверджені / розв'язані) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає claims |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Поновити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Перелік власних активних сесій викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

Методи `signIn`, `validateToken`, `validateSession`, `refreshSession` і `signOut` усі мають `allowAnonymous` (ідентифікатор сесії або токен сам є обліковими даними). `getActiveSessions` і `changePassword` мають `@Public({ auth: true })` — доступні будь-якому автентифікованому викликачеві для операцій над власною ідентичністю (без обмеження лише для адміністраторів).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Одноразова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зберегти `storage-objects` (явно вказаний bucket) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервну копію кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія включно зі станом поза базами даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Дійсний бюджет передавання даних баз, результати виконання за розкладом, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Квитанції незавершених операцій резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точно вказаної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати володіння бекендом; ніколи не відтворює дію повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нову резервну копію зі збереженням невідомого результату та обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; кожна мутація потребує ролі `admin`.

Ідентифікатор операції визначає одну спробу; його повторне використання не запускає резервне копіювання чи відновлення знову. Перед скасуванням або узгодженням прочитайте останню квитанцію: змінену ревізію буде відхилено. Скасування може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і воно не скасовує записи в базі даних, уже застосовані під час відновлення. Узгодження спостерігає за зафіксованим ресурсом виконання; воно не може вивести успіх із відсутності процесу або повторно виконати непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого актора й точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див. [перегляд невідомої резервної копії](./cli.md#backup-unknown-review) щодо онлайн- та офлайн-допуску й вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ сумісності до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє запит: використовуйте робочий процес розгортання релізів/стеків |
| `rollback({app, deployedBy?})` | Відхиляє запит до будь-якої мутації; оберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є свідченням наявності артефактів |
| `listDeployableApps()` | Порожній список: не встановлено жодного виконавця артефактів для окремих застосунків |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як свідчення реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron у Docker та через SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для оновлення інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з'єднанню |
| `getStats()` | Кількість підписників |

Усі три методи допускають переглядачів (`viewer`). Публікація є внутрішньою функцією демона.

Типізовані константи каналів і корисні навантаження подій експортуються з `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — включно з `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, а також типи `DaemonEvent<T>` і `EventChannel`):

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

Міжвузлові операції флоту: реєстрація вузлів, дренаж (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Агрегований стан здоров'я / кількість |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Встановити утримання розміщення кінцевих точок (`{ success, drainRevision }`); запущені процеси продовжують працювати |
| `resumeNode({nodeId, drainRevision})` | Зняти утримання розміщення, коли вузол має свіже серцебиття (`<= 30s`) і відповідний `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Зняти утримання розміщення на офлайн-вузлі та позначити його як офлайн (`admin`) |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
оновлення інвентарю та утримання розміщення (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) —
ролі `operator`; `releaseOfflineNode` потребує ролі `admin`. Планувальник записує локальну живучість для власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки стану — виконує HTTP / TCP / DB-перевірки на вимогу.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар підготовленої інфраструктури, керування контейнерами та вхідний трафік, що належить хосту.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers({owner?}?)` | Усі керовані контейнери (необов'язковий фільтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Розв'язані хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити наявну інфраструктуру стека для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитати вибрані юніти хоста без читання командних рядків, журналів або облікових даних |
| `selectGatewayModule` | Перевірити й обрати переглянутий Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати володіння вхідним трафіком або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані для публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити вхідний трафік власника з перевіркою поколінь |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення, використовуючи очікуване покоління |
| `recoverHostIngress` | Відновити перервану публікацію вхідного трафіку |
| `observeStorage` / `storageActivity` | Прочитати локальні запаси сховища, обмеження монтування (`readyDecline?`, `commitReceipts?`) та активні/призупинені резервування пакетів сховища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Перевіряти, захищати від несанкціонованих відхилень або ексклюзивних сесій відновлення, резервувати, надсилати, розраховувати та підтверджувати збережені квитанції коміту для обмежених квитків пакетів сховища контролера (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` приймає необов'язкові `declineId`, `headroom`, `commitKey` та `commitSuccessor` (`StorageStatusRequest`) і повертає `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` та `commitReceipt`; `guardStorageDecline` запобігає прийняттю другого запису застарілим контролером після несанкціонованого відхилення; `guardStorageRecovery` / `readStorageRecovery` призначають і звільняють одну сесію відновлення наступника на область дії; `acknowledgeStorageCommit` звільняє збережений слот розрахунку `retainCommit: true` після локального підтвердження; підтримує `observedSettlement: true`, прив'язку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свіжий пост-запис `settleStorage({ ticket, outcome, snapshot?, recovery? })` та незатребуване відкликання через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Користувачі з роллю `viewer` можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів потребують ролі оператора або адміністратора. Деталі підключення, підготовка інфраструктури, інспектування хоста та вибір шлюзу допускають операторів, адміністраторів і автентифіковані машини. Налаштування вхідного трафіку, відкат перехоплення та відновлення потребують `admin` або `service_role`. Облікові дані сервісу надають доступ лише до тих методів, які їх допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Отримати список подів |
| `getPod({name, namespace?})` | Отримати один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки журналів |
| `listDeployments({namespace?})` | Отримати список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати розгортання |
| `restartDeployment({name, namespace?})` | Поступовий перезапуск (rolling restart) |
| `listServices({namespace?})` | Отримати список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується через `omnitron k8s ...`. Кожен метод вимагає роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до журналів і потокове читання.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Відфільтрувати журнали |
| `getLogStats()` | Статистика розміру журналів і ротації за кожним застосунком |
| `getIngestionStats()` | Загальна кількість прийнятих і відкинутих записів, а також заповненість буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Останні `tail` записів від найстаріших до найновіших (за замовчуванням 100) |
| `readLocalLaunchLogs({handles, ...})` | Посторінкове читання локальних для отримувача рядків таблиці `logs` бази даних (`nodeId IS NULL`) для підтверджених дескрипторів і вікна запуску (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
параметр повнотекстового фільтра має назву `search`, а не `grep`, і `streamLogs` працює
за принципом опитування — він повертає сторінку, що завершується поточним моментом, і не утримує
підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевіряти зареєстровану машину, переглядати історію її стану або керувати її програмним забезпеченням. Порядок операцій наведено в розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Інше | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Відновлення історичних даних (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з пакетами (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчальне відпрацювання доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Початкове встановлення Linux (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; потребує чистої збірки контролера та записує в аудит `node.initial.<phase>`) |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Оновлення пар user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (відкриває `preflightSelectionRevision` у `KernelRolloutTarget`) |

Містить механізм смуг безвідмовної роботи, який вебзастосунок використовує для відображення
зелених, жовтих і червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та оболонки (shell), спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` та стабільні ідентифікатори запусків, згенеровані стороною виклику, використовують єдиний надійний контракт виконання. Усі методи вимагають роль `admin`; сесія людини повторно перевіряється на межі сервісу. Зміни стану мають фіксувати аудиторський намір до набрання чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити конвеєр |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити переглянуте визначення, зберігаючи його ID та історію запусків |
| `getPipeline({id, workspace?})` | Прочитати один конвеєр, його ревізію та можливість умовного оновлення |
| `listPipelines(query?)` | Отримати список зареєстрованих визначень (необов'язковий запит пагінації/фільтрації) |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують поточні цілі, а запуски — цілі, зафіксовані під час прийняття. |
| `deletePipeline({id})` | Видалити конвеєр |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Взяти в роботу переглянутий запит один раз або відновити наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити виконання з переглянутої контрольної точки, зберігаючи виконану роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без відправлення команд, зберігаючи сходження стану цілі або невідомий результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ID запуску |
| `cancelRun({runId})` | Запитати скасування та дочекатися завершення підконтрольного виконання, повертаючи `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кроках, `remoteOutcome?: 'completed' \| 'unconfirmed'` та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містять виводу кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити репетицію фізичного відновлення PostgreSQL та зафіксовані свідчення |

Докладніше про обмеження виконання, перегляд ревізій, скасування та відновлення після збоїв дивіться в розділі [Автоматизація Xec](./automation.md). Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Верифікований резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережувані свідчення встановлення та власника окремо від збереженого визначення. Дивіться [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованим середовищем (sandbox) для недовіреного коду агентів.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` є операцією лише для адміністраторів: вона фіксує декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок.
Вона повертає `refreshed` і `failures` для кожного застосунку, зберігаючи попередні метадані
в разі збою. Методи перегляду `getTopology` і `getTopologyWorkspace` повідомляють джерело
декларації, час фіксації та попередження про покриття без імпортування коду початкового завантаження. Див.
[покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція перегляду. Вона порівнює хеші збережених архівів і кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог `OmnitronDaemon.inspectInstalledArtifacts({ names })` приймає канонічні ключі інвентарю власника та допускає читачів-людей і автентифіковані сервісні ідентичності кластера. Обидві операції доступні лише для читання, обмежені за ресурсами та відсутні в опитуванні стану. Див. [свідчення релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція перегляду. Вона повертає перевірки передумов із мітками часу, заплановані зміни та явне неперевірене покриття без підготовки інфраструктури чи імпортування модулів початкового завантаження застосунків. Імена імпортованої конфігурації
розв'язуються в ту саму область виконання, що й Start; у звіті зберігаються публічні імена
проєкту та стека. Паралельні читачі спільно використовують поточну перевірку, що вже триває. Див.
[готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу на кожному вузлі.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки проєкту й топологія | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка й відновлення на отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація й передача на отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція й відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` і `migrateRelease` (лише для адміністраторів) перевіряють і запускають підготовлені локальні міграції релізу щодо збережених прив'язок PostgreSQL із по-програмними журналами обліку (відхиляються методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (лише для адміністраторів) прив'язує одноразові лічильники спроб контролера для відновлюваної диспетчеризації релізу, `checkRelease`/`deployReviewedRelease` приймають `applicationChange` (`{ add }` або `{ returnOf }`) за умови `infrastructure: 'preserve'`, а `stackMaintenance` додатково підтримує перевірені дії обслуговування пар користувачів `'review' | 'hold' | 'verify' | 'release'` з `userHold` (повертаючи `UserMaintenanceReceipt` і `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступний лише адміністраторам. Без `review` він формує попередній перегляд локального перезавантаження шлюзу робочого дерева
для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git
відносно змонтованого checkout-каталогу та збереженого контейнера (`operation: 'reload'` або
`'adopt'`). Передача `retainedStop` (UUID v4 у нижньому регістрі поточного
завершеного `--keep-infrastructure` зупинення на вимкненому локальному стеку) перевіряє холодний
шлюз checkout без запуску застосунків (`savedStart: null`,
`launch: 'separate-review-required'`). Передача повернутого 64-символьного дайджесту SHA-256
`review` застосовує саме цей перехід і фіксує в аудиті
`project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо присутній)
без записування локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидва лише для адміністраторів)
координують перевірене відновлення після відхиленого прямого завантаження шлюзу.
`reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий
селектор, покоління обслуговування та свідчення відмови під орендою хоста, повертаючи
`{ gatewayReview }`. Передача `gatewayReview` до `retryPublishedApplications`
виконує одну повторну спробу лише для статики без перевстановлення застосунків, зміни
селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи
назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочої області.
Базова назва каталогу не є запитом на перейменування. Зупиніть активні стеки або ті, що запускаються, перед
переміщенням проєкту в інший каталог релізів. Конфігурація перезавантажується з
нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін.
Використовуйте незмінний каталог релізів для оновлень; змінне символічне посилання `current` може
інакше спричинити розбіжність між визначеннями процесів і ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають роль
`viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; CRUD проєктів
(`addProject`, `updateProject`, `removeProject`) і CRUD стеків
(`createStack`, `deleteStack`) — `admin`. Цільові мутації (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) також вимагають `admin`. Вони зберігають цільовий намір,
а не виконувану конфігурацію розгортання. Див. [контракт робочої області](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і
`stopStack({ project, stack, review?, keepInfrastructure? })` використовують один і той самий суворий
булевий режим. Якщо значення не передано або передано `false`, контейнери стека видаляються після зупинки
застосунків; `true` зберігає їх і володіння ними. Рядки, числа та `null` є
недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера;
його зміна робить перевірку недійсною. Підтверджена квитанція збереження фіксує
`keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`.
Публічний `stopOperation.keepInfrastructure` переносить вибраний режим через перезавантаження сторінки
та бекенду. Збереження залишає вибір релізу, але вимикає автоматичний
запуск застосунків, так само як повна зупинка. Воно не додає шлях виконання лише для
адміністраторів і не надає читачеві дозволу на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD зашифрованих секретів.

| Метод | Дія |
| ----- | --- |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Показати список ключів (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати та зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди захищено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна, використовується в
кластерному режимі).

| Метод | Дія |
| ----- | --- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Завантажити очікувані дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу на воркері позначений тестовий інцидент для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати свідчення воркера для вихідного тікета. Обидва методи навчальної тривоги вимагають `service_role`. |
| `ackDrained({ids, receipt?})` | Підтвердити те, що викликач надійно прийняв на зберігання |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісна ідентичність |
| `acknowledgeReconciliation({proofs})` | Закрити збережені свідчення за прив'язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтвердити вивантажений пакет або закрити історичні свідчення. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Перевірка використовується за замовчуванням. Передайте `restore: true` для відновлення. Контролер прив'язує кожен пакет до свого автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Промислова реплікація використовує автентифіковане mesh-з'єднання master-вузла для завантаження
пакетів `drainBuffer` із кожного slave-вузла. Master приймає пакет перед викликом
`ackDrained`; очікувані записи залишаються доступними для повторної спроби до підтвердження.
Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи журналюються як
помилки й підтверджуються явно.

Під час діагностики реплікації перевіряйте очікувані записи, останнє
підтвердження, доступність вузла та журнали mesh.
Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Дія |
| ----- | --- |
| `getSnapshot({ fresh?, section? }?)` | ЦП хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує одного спільного збору, коли кешований знімок застарів; передайте `{ fresh: true, section: 'disks' }` для легкого `DiskSnapshot`. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Ефект |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретранслятора для авторизованих читачів і машинних вузлів на майстрі |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID перевірки, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного запиту перевірки, очищення вибраної таблиці (або таблиць) і фіксація квитанції аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Воркери використовують автентифікований протокол `OmnitronSync` для реплікації
журналів і метрик; контролер підтверджує зафіксовані дані (див.
[докази реплікації](./cluster.md)).

Операції скидання вимагають контролера PostgreSQL з увімкненим сховищем аудиту
(воркери/слейви та демони лише з SQLite їх відхиляють). Кожна перевірка прив'язується до
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) викликача та
ідентифікатора бази даних/таблиці (`oid` і `pg_relation_filenode`), діє протягом 120
секунд і споживається до початку виконання запиту до бази даних.

Спільні DTO та перевірки типів часу виконання експортуються з
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`.
Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) і
[Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду (lease) PostgreSQL.

| Метод | Ефект |
| --- | --- |
| `getClusterState()` | Повноваження, причина, тривала епоха, актуальність оренди, спостережуваний лідер і кількість вузлів-учасників |
| `stepDown()` | Локально скласти повноваження лідера та звільнити епоху цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або сервісної ідентичності площини керування.
Складання повноважень вимагає ролі адміністратора. Попередні
анонімні методи голосування та heartbeat були видалені. Спостереження оренди не є
бар'єром ізоляції (fence) для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Отримання та запит розподілених трасувань.

| Метод | Ефект |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати пакет спанів |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Повторення ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспекція лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл і масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, завершення роботи, секрети, зміна ролей |
| анонімний   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесій |

Методи одного й того самого сервісу можуть відрізнятися за необхідною роллю:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача
  (`@Public({ auth: true })`) і працює з власною ідентичністю викликача
  — без обмеження лише для адміністратора.
- `OmnitronProject.listProjects` вимагає `viewer`;
  `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack`
  — `admin`.

## Запит до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном, якщо замінити URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні
допоміжні засоби площини керування, зокрема `isLostRpcAcknowledgement` (що відрізняє
неоднозначну втрату транспорту від підтвердженої відмови RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` і
`projectStarterOptions`.

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження має приймати запити зі зміщеним номером порту,
відкладаючи фонові завдання з побічними ефектами до явної верифікації,
експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Вона
відфільтровує лише фонові модулі без портів прослуховування або відкритої топології,
застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб читачі метаданих та
звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик методів змінення стану через публічну TCP-площину без
  RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише
  за умови належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення
  резервної копії) можуть виконуватися хвилинами — надавайте перевагу патерну «запустив і забув»
  (запустіть виконання та опитуйте статус) замість тривалого утримання RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй вихідній черзі (outbox). Відстежуйте доставку через зареєстрований вузол і його квитанції збереження.
- **Ставлення до `OmnitronSync` як до публічного API.** Це внутрішній
  механізм взаємодії між демонами. Його структура може змінюватися між релізами без
  попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` і
`deployments`. Оператори можуть використовувати `previewTests` для перевірки вибірки тестів для
запитаної ревізії проєкту перед початком збірки; і `projectCommit`, і
`testBase` приймають повні 40-символьні SHA-1 або 64-символьні SHA-256 Git OID у нижньому регістрі
та повинні мати однаковий формат об'єктів. `prune` (лише для адміністратора) приймає
необов'язковий параметр області `project`, захищає активні вибори стеків (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а також докази воркера або
споживача) разом з історією аудиту, відхиляє застаріле `apply: true` та вимагає
64-символьний шістнадцятковий дайджест `review`, повернутий його попереднім переглядом, перед видаленням артефактів.
У типовому приватному сховищі релізів контролера (коли `OMNITRON_RELEASES_DIR` не задано
й немає активних або поставлених у чергу збірок) підтверджені розгортання застосунків також
автоматично виводять з обігу застарілі архіви застосунків без посилань, зберігаючи
цільові версії для відкату, шляхи шлюзу `statics/`, ідентичність маніфесту та журнали підготовки
(із записом подій аудиту `release.retention.archived` або `release.retention.deferred`). Виконання збірок і стан артефактів відокремлені від історії розгортань. Опис робочого процесу див. у розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає `available` і `list`, обидва доступні лише адміністраторам.
Перевіряйте доступність, перш ніж інтерпретувати порожній результат як доказ того, що жодна
операція не виконувалася. Журнал аудиту фіксує, хто запитував зміни
площини керування та їхні результати.

## Адміністрування консолі та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до консолі](./access.md) щодо транзакцій, аудиту та відкликання сесій.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння, перевірки хостів і обмеженого двійкового введення/виведення. Обидва сервіси зареєстровані на майстрі; вони не є API для керування користувачами застосунку.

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


## Сервіси файлового простору {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Обмеження ролі |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адміністратор + активна людська сесія / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | автентифікована сервісна ідентичність mesh-мережі |

`OmnitronFiles` — це API адміністратора лише для майстра: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode` працює на кожному вузлі та надає `invoke` (типізований файловий протокол v1 для доступу до ОС, приватного проміжного зберігання та тривалих квитанцій запису) і `confirmArchiveRetirement` (сповіщення отримувача лише для слейва, яке підтверджує виведені з обігу архіви передачі після підтвердженого просування релізу) виключно для автентифікованих сервісних вузлів площини керування (`service_role`). Це не проксі-сервіс RPC для браузера чи застосунку. Див. [Файловий простір](./files.md).


Операції зупинення, відновлення, маршрутизації та передачі керування на отримувачі в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють право власності та допуск перед застосуванням ефекту. Їхні тривалі
квитанції доступні контролеру після переривання транспорту.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL
за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегуючи ізоляцію записувача
та тривале збереження результатів незалежному локальному
Unix-сокетному сервісу отримувача `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково
надає `markNotificationsRead` (і `inboxFor` у `notifications`) поряд з
`OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій про прочитання приватних вхідних повідомлень
через Netron (`daemon.inbox_changed`). Мутації контейнерів у
`OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб
застаріла дія не могла вплинути на повторно створений контейнер. Див.
[Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Консоль](./console.md) — вебзастосунок використовує ті самі сервіси
