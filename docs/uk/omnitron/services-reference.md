---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон — назви, методи, ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Довідник сервісів {#services-reference}

Нижче наведено ідентифікатори сервісів і кількість публічних методів для [проіндексованого вихідного коду](../reference/api-index.mdx). Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол (peer) використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях
на ваш окремо отриманий вихідний код Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання площини керування (статус); локальний адміністратор Unix (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (чинні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активний сеанс користувача / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні підтвердження прочитання) + operator (зміна) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміна) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкіт) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | читання для viewer і зміни інвентарю для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графи й подають пропозиції для кімнат. Адміністратори керують активаціями, доставками та підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє підтвердження контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для зондування вузла-учасника й підтвердження отримання. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | інвентар для viewer, керування контейнерами для operator, обмежені дії з хостом і шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | інвентар для viewer, операції з пакетами для operator, відновлення, навчання та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або специфічний для церемонії доказ. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активний сеанс користувача / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | читання та перегляди для viewer, запуск/зупинка для operator, керування реєстраціями, перезавантаженнями локального шлюзу, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних для admin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | інвентар для viewer, попередній перегляд тестів, журнали, збірка та атестація для operator, очищення й перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор інстансу через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії в кімнатах для operator, інструменти в межах ходу (turn-scoped) та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | читання площини керування, обмежене відновлення та навчальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері надається на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та відступ (step-down) адміністратора |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає свій захищений ролями фасад метрик та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | читання для viewer / площини керування (включно з `getStorageStatus`); `flush` для operator / площини керування; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` і `ready`, 5 детальних методів вимагають доступу на читання площини керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого підключення. Він повідомляє про виявлену відкриту поверхню як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують формат `Omnitron<Subsystem>` у PascalCase без
суфікса версії. `Health@1.0.0` є винятком, і його не буде
перейменовано: це власна версіонована форма Netron, оголошена пакетом
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тому Omnitron не може її змінювати. Виконуйте запити до нього разом із суфіксом.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується невдачею, демон записує в журнал наявні в нього ідентифікатори.
Цей список є **надмножиною** переліку на цій сторінці: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поруч із власними сервісами демона.
Наявність імені в цьому списку не свідчить про те, що це сервіс демона, а його відсутність
на цій сторінці не свідчить про прогалину.

Звертайтеся до сервісів через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок роблять під капотом саме це. Типізовані клієнтські
інтерфейси публікуються з підшляху `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); інші сервіси можна запитувати
без типізації через `queryInterface(serviceId)`.

## Огляд кожного сервісу {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Повні типи
параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts`
та типах `src/shared/dto/`, які цей файл імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для визначених оператором порогів (метрика
перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від одночасного редагування) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` із необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts({limit?, inboxFor?})` | Поточні активні нерозв'язані сповіщення (передайте `inboxFor`, щоб спроєктувати стан прочитання для кожного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти підтвердження прочитання вхідних сповіщень для конкретного користувача (`viewer`+) |
| `getSummary()` | Зведені підсумки (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сеансами, видача JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сеанс; повертає JWT + ідентифікатор сеансу |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сеансу |
| `refreshSession({sessionId})` | Подовжити строк дії сеансу |
| `signOut({sessionId})` | Завершити сеанс |
| `getActiveSessions()` | Перелік власних активних сеансів ініціатора виклику |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` та
`signOut` усі мають прапорець `allowAnonymous` (обліковими даними є ідентифікатор сеансу / токен). `getActiveSessions` і `changePassword` мають
`@Public({ auth: true })` — доступні будь-якому автентифікованому ініціатору виклику для роботи з
власною ідентичністю (без вимоги ролі admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання, відновлення та планування для баз даних.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зняти `storage-objects` (явно вказаний bucket) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервну копію кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія включно зі станом поза базами даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Чинний бюджет передачі баз даних, результати розкладів, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Очікувані квитанції операцій резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Запросити скасування точної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати володіння бекендом; ніколи не відтворювати ефект повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нове резервне копіювання зі збереженням невідомого результату та обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) потребують ролі
`viewer`; кожна операція зміни вимагає `admin`.

Ідентифікатор операції визначає одну спробу;
повторне його використання не запускає резервне копіювання чи відновлення знову. Прочитайте останню квитанцію
перед скасуванням або звіркою: змінена ревізія відхиляється. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
скасовує записи в базу даних, уже застосовані під час відновлення. Звірка спостерігає за
зафіксованим ресурсом виконання; вона не може виснувати успіх із відсутнього процесу чи
повторно відтворити непідтверджену операцію. Адміністративний розгляд фіксує автентифікованого суб'єкта
та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див.
[перегляд невідомої резервної копії](./cli.md#backup-unknown-review) щодо допуску в режимах online/offline
та вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для сумісності до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє виконання: використовуйте робочий процес розгортання релізу/стека |
| `rollback({app, deployedBy?})` | Відхиляє виконання до будь-якої зміни стану; виберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням наявності артефакту |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як свідчення реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron через Docker і SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи допускають переглядачів. Публікація є внутрішньою функцією демона.

Типізовані константи каналів і корисні навантаження подій експортуються з `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — включно з `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, а також типи `DaemonEvent<T>` та `EventChannel`):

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

Міжвузлові операції парку вузлів: реєстрація вузлів, виведення з експлуатації (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Агрегований стан здоров’я та лічильники |
| `registerNode(registration)` | Додати вузол до парку |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити або понизити роль вузла |
| `drainNode({nodeId})` | Вивести робочі навантаження з вузла |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`; операції зміни (`registerNode`, `removeNode`, `setRole`, `drainNode`) — ролі `operator`. Планувальник фіксує локальну активність (liveness) відносно власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки стану — виконує перевірки HTTP / TCP / БД за запитом.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити всі застосунки |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар розгорнутої інфраструктури, керування контейнерами та вхідний трафік (ingress), що належить хосту.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити наявну інфраструктуру стека для збереження без узгодження її стану |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, журналів або облікових даних |
| `selectGatewayModule` | Перевірити й вибрати перевірений модуль Lua на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на ingress або прочитати налаштований/фактичний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевірками покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення за очікуваним поколінням |
| `recoverHostIngress` | Відновити перервану публікацію ingress |

Переглядачі можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів вимагають ролі оператора або адміністратора. Доступ до параметрів підключення, розгортання інфраструктури, інспектування хоста та вибору шлюзу дозволено операторам, адміністраторам та автентифікованим машинам. Налаштування ingress, відкат перехоплення та відновлення вимагають ролі `admin` або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки журналів |
| `listDeployments({namespace?})` | Список розгортань (deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Поступовий перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується командами `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до журналів і потокова передача.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати журнали |
| `getLogStats()` | Статистика розміру та ротації журналів за застосунками |
| `getIngestionStats()` | Загальна кількість прийнятих і відкинутих записів та глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів, від найстаріших до найновіших (за замовчуванням 100) |
| `readLocalLaunchLogs({app, ...})` | Читати локальні файли запуску stdout/stderr (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що повнотекстовий фільтр називається `search`, а не `grep`, і `streamLogs` працює за принципом опитування — він повертає сторінку записів до поточного моменту, а не утримує відкриту підписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевірити зареєстровану машину, переглянути історію її стану або керувати її програмним забезпеченням. Порядок операцій наведено в розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Історичне відновлення (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Тренування доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм смужок безвідмовної роботи (uptime-bar), який вебзастосунок використовує для побудови зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація через Xec і shell, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, методи `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні ідентифікатори запусків, згенеровані стороною виклику, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Операції зміни стану повинні зафіксувати намір в аудиті до набуття чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити перевірене визначення, зберігаючи його ID та історію запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Список усіх зареєстрованих визначень |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраної робочої області. Визначення використовують поточні цілі, а запуски — цілі, зафіксовані під час допуску. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Одноразово взяти в роботу перевірений запит або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити з перевіреної контрольної точки, зберігаючи виконану роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без диспетчеризації, зберігаючи сходження цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ID запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення керованого виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим за розміром виводом і діагностикою для кожного кроку |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містять виводу кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити репетицію фізичного відновлення PostgreSQL та зафіксовані її свідчення |

Докладніше про обмеження виконання, перевірку ревізій, скасування та відновлення після збоїв див. у розділі [Автоматизація Xec](./automation.md). Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентичність артефакту-виробника та скомпільовану точку входу відносно пакета. Виконуваний файл надає перевірений резидентний власник. Записи `PipelineReleaseExecution` для кожної спроби зберігають свідчення про фактичне встановлення та власника окремо від збереженого визначення. Див. [кроки із закріпленим релізом](./automation.md#execute-a-pinned-release). Дочірній процес не є пісочницею для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступний лише для адміністраторів (`admin`): він фіксує оголошення завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Він повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Операції перегляду `getTopology` і `getTopologyWorkspace` для ролі `viewer` повідомляють джерело оголошення, час фіксації та попередження про покриття без імпорту коду завантаження. Див. [покриття оголошень](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція перегляду (`viewer`). Вона порівнює хеші та кількість байтів збережених архівів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентаря власника та допускає читачів-людей і автентифіковані ідентичності сервісів кластера. Обидві операції працюють лише на читання, обмежені за обсягом і відсутні в опитуванні статусу. Див. [свідчення релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція перегляду (`viewer`). Вона повертає перевірки передумов із мітками часу, заплановані зміни та явне неперевірене покриття без підготовки інфраструктури чи імпорту завантажувачів застосунків. Імпортовані імена конфігурацій розв’язуються в ту саму область виконання, що й Start; у звіті зберігаються публічні імена проєкту та стека. Паралельні читачі спільно використовують поточну інспекцію. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу на рівні вузла.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки й топологія проєкту | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільова робоча область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка й відновлення отримувача | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація й передача отримувача | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція й відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступний лише для адміністраторів (`admin`). Без `review` він формує попередній перегляд перезавантаження шлюзу локального робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git відносно змонтованого робочого дерева та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передання `retainedStop` (UUID v4 у нижньому регістрі поточної завершеної зупинки `--keep-infrastructure` у вимкненому локальному стеку) перевіряє холодний шлюз робочого дерева без запуску застосунків (`savedStart: null`, `launch: 'separate-review-required'`). Передання поверненого 64-символьного дайджесту SHA-256 `review` застосовує саме цей перехід і записує подію аудиту `project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо його передано) без збереження локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` та `retryPublishedApplications` (обидва доступні лише для `admin`) координують перевірене відновлення після відхиленого прямого завантаження шлюзу. `reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий селектор, покоління обслуговування та свідчення відмови під орендою хоста, повертаючи `{ gatewayReview }`. Передання `gatewayReview` до `retryPublishedApplications` виконує одну повторну спробу лише для статики без повторного встановлення застосунків, зміни селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочої області. Базове ім’я каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перш ніж переміщувати проєкт до іншого каталогу релізу. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Використовуйте незмінний каталог релізу для оновлень; інакше змінне символічне посилання `current` може призвести до розбіжності між визначеннями процесів і ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; CRUD для проєктів (`addProject`, `updateProject`, `removeProject`) і CRUD для стеків (`createStack`, `deleteStack`) — `admin`. Цільові мутації (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочої області](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і `stopStack({ project, stack, review?, keepInfrastructure? })` використовують той самий суворий булевий режим. Якщо параметр опущено або передано `false`, контейнери стека видаляються після зупинки застосунків; `true` зберігає їх і володіння ними. Рядки, числа та `null` є недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його зміна робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` зберігає вибраний режим між перезавантаженнями сторінки та бекенда. Збереження зберігає вибір релізу, але вимикає автоматичний запуск застосунків, так само як і повна зупинка. Воно не додає шляху виконання лише для адміністратора й не надає ролі `viewer` прав на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD для зашифрованих секретів.

| Метод | Ефект |
| ----- | ----- |
| `get({key})` | Розшифрувати й прочитати один секрет |
| `set({key, value})` | Зашифрувати й зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелік ключів (значення приховано) |
| `generate({key, bytes?, encoding?})` | Згенерувати й зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (сервіс-до-сервісу, використовується в кластерному режимі).

| Метод | Ефект |
| ----- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати накопичені дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу позначений тестовий інцидент на воркері для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати свідчення воркера для початкового тікета. Обидва методи навчальної тривоги вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; ідентичність адміністратора або сервісу |
| `acknowledgeReconciliation({proofs})` | Узгодити збережені свідчення з прив’язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтвердити вичитаний пакет або узгодити історичні свідчення. Адміністратори інспектують і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Інспекція є поведінкою за замовчуванням. Передайте `restore: true` для відновлення. Контролер прив’язує кожен пакет до його автентифікованого вузлового з’єднання. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Продакшн-реплікація використовує автентифіковане mesh-з’єднання майстра для витягування пакетів `drainBuffer` із кожного підлеглого вузла. Майстер поглинає пакет перед викликом `ackDrained`; записи, що очікують, залишаються доступними для повторної спроби до підтвердження. Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи журналюються як помилки й підтверджуються явно.

Під час діагностики реплікації перевіряйте записи в очікуванні, останнє підтвердження, доступність вузла та журнали mesh. Недоступне значення свідчить про невідомий стан, а не про порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Ефект |
| ----- | ----- |
| `getSnapshot({ fresh? }?)` | ЦП хоста, пам’ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує на один спільний збір, коли кешований знімок застарів. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Ефект |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляції для авторизованих читачів і машинних вузлів на головному контролері |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID перевірки, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного запису перевірки, очищення вибраних таблиць і фіксація квитанції аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Робочі вузли використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик; контролер підтверджує зафіксовані дані (див. [докази реплікації](./cluster.md)).

Операції скидання вимагають контролера PostgreSQL з увімкненим сховищем аудиту (робочі/підлеглі вузли та демони лише з SQLite відхиляють їх). Кожна перевірка прив'язана до `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) викликача та ідентичності бази даних/таблиці (`oid` і `pg_relation_filenode`), спливає через 120 секунд і споживається перед початком виконання в базі даних.

Спільні DTO та перевірки типів часу виконання експортуються з `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`. Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) і [Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, робочі вузли та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду в PostgreSQL.

| Метод | Ефект |
| --- | --- |
| `getClusterState()` | Повноваження, причина, довготривала епоха, актуальність оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локальне складання повноважень і звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або сервісної ідентичності площини керування. Складання повноважень вимагає прав адміністратора. Колишні анонімні методи голосування та пульсу видалено. Спостереження за орендою не є бар'єром для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Прийом і запити розподілених трасувань.

| Метод | Ефект |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати кілька |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / тривалістю / статусом / часовим діапазоном |
| `getServiceMap()` | Виведена топологія викликів сервісів |

## Огляд ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспектування лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл + масштабування |
| `admin`     | Лише `admin`                       | Довільне виконання, автоматизація, SSH, завершення роботи, секрети, зміна ролей |
| анонімна    | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть відрізнятися за роллю:
- `OmnitronAuth.signIn` є анонімним; `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача (`@Public({ auth: true })`) і працює з власною ідентичністю викликача — без обмеження роллю admin.
- `OmnitronProject.listProjects` вимагає ролі viewer; `OmnitronProject.startStack` — operator; `OmnitronProject.deleteStack` — admin.

## Виконання запитів до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном після заміни URL (`tcp://server:9700`).

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження має приймати запити на зміщеному порту, водночас відкладаючи фонові завдання з побічними ефектами до явної перевірки, експортуйте його визначення через `defineRequestOnly(input, spec)` з `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Воно відфільтровує суто фонові модулі без портів прослуховування чи відкритої топології, застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб зчитувачі метаданих та звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик мутуючих методів через публічну площину TCP без RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення резервної копії) можуть виконуватися хвилинами — надавайте перевагу патерну «запустити й забути» (запустити виконання, опитувати статус) замість тривалого утримання RPC.
- **Надсилання неавтентифікованої телеметрії демону.** Керовані робочі вузли зберігають записи реплікації у своїй вихідній черзі. Відстежуйте доставку через зареєстрований вузол і його квитанції збереження.
- **Трактування `OmnitronSync` як публічного API.** Це внутрішній механізм взаємодії між демонами. Його структура може змінюватися між релізами без попередження.

## Сервіси релізів і аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` і `deployments`. Оператори можуть використовувати `previewTests` для перевірки вибірки тестів на запитаній ревізії проєкту перед початком збірки. Виконання збірки та стан артефактів відокремлені від історії розгортань. Опис робочого процесу див. у [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає `available` і `list`, обидва доступні лише адміністраторам. Перевіряйте доступність перед тим, як інтерпретувати порожній результат як доказ того, що жодної операції не відбувалося. Журнал аудиту фіксує, хто запитував зміни площини керування та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до Console](./access.md) щодо транзакцій, аудиту та відкликання сесій.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння, перевірки хоста та обмеженого бінарного вводу/виводу. Обидва сервіси зареєстровані на головному вузлі; вони не є API для керування користувачами застосунку.

## Додаткові методи сервісів демона {#additional-daemon-service-methods}

| Сервіс | Публічні методи |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |

## Сервіси файлового робочого простору {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована сервісна ідентичність мережі |

`OmnitronFiles` — це API адміністратора лише на головному вузлі: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode.invoke` працює на кожному вузлі й приймає типізований файловий протокол v1 лише від автентифікованих сервісних вузлів площини керування. Він реалізує доступ на рівні ОС, приватне проміжне розміщення і довготривалі квитанції запису. Це не проксі RPC для браузера чи застосунку. Див. [Файловий робочий простір](./files.md).

Операції зупинки отримувача, відновлення, маршрутизації та передачі керування в `OmnitronProject` приймають лише автентифіковані машинні облікові дані. `stopStack` і `resumeInstalledStack` координують їх від імені оператора. Вузли перевіряють володіння та допуск перед застосуванням ефекту. Їхні довготривалі квитанції доступні контролеру після переривання транспорту.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегуючи блокування запису та довготривале збереження результату незалежному локальному сервісу Unix-сокета отримувача `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково надає `markNotificationsRead` (та `inboxFor` у `notifications`) поряд із `OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій прочитання приватних вхідних повідомлень через Netron (`daemon.inbox_changed`). Мутації контейнерів у `OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб застаріла дія не могла вплинути на перестворений контейнер. Див. [Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з методів тут
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
