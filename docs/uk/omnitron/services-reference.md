---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон — назви, методи, ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# Довідник сервісів {#services-reference}

Нижче наведено ідентифікатори сервісів і кількість публічних методів для [проіндексованих вихідних файлів](../reference/api-index.mdx). Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол використовують різні сервіси для перегляду передавання потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши приклад шляху
на вашу окремо отриману локальну копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` з демона й імпортованого сервісу стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типове) |
| ---- | ------------------------------ | ------ | ---------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання площини керування (status); локальний адміністратор Unix (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (ефективні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія людини / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні підтвердження прочитання) + operator (зміни) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 з автентифікацією) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміни) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, скасування підписки, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Читання для viewer і зміни інвентаризації для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори виконують попередній перегляд графів і подають пропозиції для кімнат. Адміністратори керують активаціями, доставленням і підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє квитанцію контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск до передавання для перевірки вузла й квитанції. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Інвентаризація для viewer, керування контейнерами для operator, обмежені дії з хостом і шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналу й статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Інвентаризація для viewer, операції з пакетами (bundle) для operator, відновлення, навчання та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або доказ, специфічний для церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія людини / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Читання та перевірка для viewer, запуск/зупинка для operator, керування реєстраціями, локальними перезавантаженнями шлюзу, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних для admin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентаризація для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії в кімнаті для operator, інструменти в межах ходу та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання площини керування, обмежене відновлення та суто машинні операції навчань |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (надходження даних) |

Участь у кластері доступна на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------------------ | ------ | ------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень адміністратором |

Плюс базовий супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | --------------------- | ------ | ------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає захищений ролями фасад метрик та імпортує сервіс стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | --------------------- | ------ | ------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer / площини керування (включно з `getStorageStatus`); `flush` для operator / площини керування; `cleanup` і `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` і `ready`; 5 деталізованих методів вимагають доступу на читання до площини керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він звітує про виявлену відкритість як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують формат PascalCase `Omnitron<Subsystem>` без
суфікса версії. `Health@1.0.0` є винятком, і його не перейменовуватимуть:
цей ідентифікатор має власну версіоновану форму Netron, оголошену в
`@omnitron-dev/titan-health` для кожного застосунку, що імпортує
модуль, тому Omnitron не може його змінювати. Запитуйте його разом із
суфіксом.

## Що містить `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується помилкою, демон записує в журнал наявні в нього ідентифікатори.
Цей список є **надмножиною** переліку на цій сторінці: керовані застосунки реєструють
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
інтерфейси публікуються з підшляху `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); інші сервіси можна запитувати
без типізації через `queryInterface(serviceId)`.

## Зведення за сервісами {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Повні
типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts`
та типах `src/shared/dto/`, які цей файл імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставлення для визначених оператором порогових значень (метрика
перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ----- | --- |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від одночасного редагування) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` з необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацювання сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts({limit?, inboxFor?})` | Активні невирішені сповіщення, що зараз спрацьовують (передайте `inboxFor`, щоб спроєктувати стан прочитання для кожного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти підтвердження прочитання вхідних сповіщень для кожного користувача (`viewer`+) |
| `getSummary()` | Агреговані лічильники (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ----- | --- |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Продовжити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Переглянути список власних активних сесій викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` і
`signOut` усі мають `allowAnonymous` (ідентифікатор сесії / токен і є
обліковими даними). `getActiveSessions` та `changePassword` позначені
`@Public({ auth: true })` — доступні будь-якому автентифікованому викликачу для роботи з
власною ідентичністю (без обмеження роллю admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ----- | --- |
| `createBackup({database, compress?, operationId?})` | Одноразова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Захоплення `storage-objects` (явний бакет) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія, включно зі станом поза базами даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Ефективний бюджет передавання баз даних, результати розкладів, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Незавершені квитанції операцій резервного копіювання та відновлення, включно з переглянутими невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати володіння бекендом; ніколи не відтворює дію повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Записати рішення адміністратора дозволити нову резервну копію, зберігаючи невідомий результат і обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; кожна зміна потребує `admin`.

Ідентифікатор операції позначає одну спробу;
його повторне використання не запускає резервне копіювання або відновлення знову. Прочитайте останню квитанцію
перед скасуванням або узгодженням: змінена ревізія відхиляється. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджене, і не
скасовує записи в базу даних, уже застосовані під час відновлення. Узгодження спостерігає за
зафіксованим ресурсом виконання; воно не може зробити висновок про успіх на основі відсутнього процесу або
повторно відтворити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого суб'єкта
та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див.
[перегляд невідомої резервної копії](./cli.md#backup-unknown-review) щодо онлайн/офлайн-допуску
та вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ сумісності до застарілих записів операцій на рівні окремого застосунку.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє виклик: використовуйте процес розгортання релізу або стеку |
| `rollback({app, deployedBy?})` | Відхиляє виклик до будь-яких змін; оберіть попередній реліз через процес стеку |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням наявності артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів на рівні окремого застосунку не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron через Docker та SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані вузли через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для
отримання живих оновлень інтерфейсу.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи доступні користувачам із правами перегляду. Публікація виконується виключно всередині демона.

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

Міжвузлові операції парку машин: реєстрація вузлів, виведення з експлуатації (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Інспектувати один вузол |
| `getSummary()` | Агрегований стан здоров’я та лічильники |
| `registerNode(registration)` | Додати вузол до парку |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити або понизити роль вузла |
| `drainNode({nodeId})` | Вивести робочі навантаження з вузла |

Операції читання (`listNodes`, `getNode`, `getSummary`) перевіряють роль `viewer`;
зміни (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
`operator`. Планувальник фіксує локальну активність у межах власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки стану — виконують HTTP-, TCP- та БД-перевірки на вимогу.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres, Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар розгорнутої інфраструктури, керування контейнерами та вхідний трафік (ingress), що належить хосту.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначений хост, порт та облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Останні рядки логів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити наявну інфраструктуру стеку для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або проінспектувати інфраструктуру на виконуючому хості |
| `observeHostStartup` | Опитати вибрані юніти хоста без читання командних рядків, логів або облікових даних |
| `selectGatewayModule` | Перевірити та обрати перевірений Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на ingress або прочитати налаштований/фактичний стан |
| `checkHostIngress` / `validateHostIngress` | Переглянути запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевірками покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення, використовуючи очікуване покоління |
| `recoverHostIngress` | Відновити перервану публікацію ingress |

Користувачі з правами перегляду можуть читати інвентар і логи. Запуск, зупинка та видалення контейнерів
вимагають прав оператора або адміністратора. Деталі підключення, провізіонінг, інспекція хоста
та вибір шлюзу доступні операторам, адміністраторам та автентифікованим
машинам. Налаштування ingress, відкат перехоплення та відновлення вимагають ролі `admin`
або `service_role`. Облікові дані сервісу надають доступ лише до тих методів, які їх допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Останні рядки логів |
| `listDeployments({namespace?})` | Список деплойментів |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується через `omnitron k8s ...`. Кожен метод вимагає `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до логів і потокова передача.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати логи |
| `getLogStats()` | Статистика розміру та ротації логів по застосунках |
| `getIngestionStats()` | Загальна кількість прийнятих і відкинутих записів та глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів, від найстаріших до новіших (за замовчуванням 100) |
| `readLocalLaunchLogs({app, ...})` | Прочитати локальні файли запуску stdout/stderr (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
повнотекстовий фільтр — це `search`, а не `grep`, а `streamLogs` працює як
опитування — він повертає сторінку, що завершується поточним моментом, і не тримає
підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевірити зареєстровану машину, переглянути історію її стану або керувати її програмним забезпеченням. Порядок операцій наведено в розділі [Доставлення та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Інше | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-мережа та телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Історичне відновлення (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчальне доставлення алертів](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Пасивне відновлення стадій | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системне доставлення та активація | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм смуг доступності, який вебзастосунок використовує для побудови
зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec і shell-скриптів, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні ідентифікатори запусків, згенеровані клієнтом, використовують єдиний надійний контракт виконання. Усі методи вимагають `admin`; сесія користувача повторно перевіряється на межі сервісу. Мутації мають записувати намір аудиту до набуття чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити перевірене визначення, зберігаючи його ID та історію запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Повернути список усіх зареєстрованих визначень |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують поточні цілі, а запуски — цілі, зафіксовані під час прийняття. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Прийняти перевірений запит один раз або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити з перевіреної контрольної точки, зберігаючи завершену роботу та блокуючи невизначені ефекти |
| `reconcileRun({runId})` | Проінспектувати віддалені квитанції запуску без відправлення, зберігаючи конвергенцію цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ідентифікатора запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення підконтрольного виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кроках та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містять виводу кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Проінспектувати репетицію фізичного відновлення PostgreSQL та її зафіксовані докази |

Див. [Автоматизація Xec](./automation.md), щоб дізнатися про обмеження виконання, перевірку ревізій, скасування та відновлення після збоїв. Крок із `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Верифікований резидентний власник надає виконуваний файл. Записи окремих спроб `PipelineReleaseExecution` зберігають спостережувані докази інсталяції та власника окремо від збереженого визначення. Див. [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є пісочницею для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступний лише для адміністраторів: він захоплює декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок.
Він повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Методи перегляду `getTopology` та `getTopologyWorkspace` повідомляють джерело декларацій, час захоплення та попередження про покриття без імпортування коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція перегляду (`viewer`). Вона порівнює збережені хеші архівів та кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збирання фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентаря власника та допускає читачів-людей і автентифіковані сервісні ідентифікатори кластера. Обидва методи працюють лише для читання, обмежені за ресурсами та відсутні в опитуванні стану. Див. [докази релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція перегляду (`viewer`). Вона повертає перевірки передумов із мітками часу, заплановані зміни та явне неперевірене покриття без розгортання ресурсів чи імпортування початкового завантаження застосунків. Імена імпортованих конфігурацій розв'язуються в ту саму область середовища виконання, що й Start; звіт зберігає публічні імена проєкту та стека. Одночасні читачі спільно використовують поточну інспекцію, що виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу для кожного вузла.

| Категорія методів | Методи |
| --------------- | ------- |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки та топологія проєкту | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення на отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передача на отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
доступний лише для адміністраторів. Без `review` він формує попередній перегляд
перезавантаження шлюзу локального робочого дерева для однієї зміни `lua/*.lua`
між двома різними 40-символьними комітами Git відносно змонтованого чекауту та
збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передача повернутого
64-символьного SHA-256 дайджесту `review` застосовує саме цей перехід і записує
подію аудиту `project.infrastructure.reload-gateway` без збереження локальних
шляхів, вмісту файлів чи спостережень воркера.

`reviewGatewayPreparation` та `retryPublishedApplications` (обидва доступні лише для адміністраторів)
координують перевірене відновлення після відхиленого прямого завантаження на шлюз.
`reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків,
прямий селектор, поточне покоління обслуговування та докази відмови під орендою
хоста, повертаючи `{ gatewayReview }`. Передача `gatewayReview` до
`retryPublishedApplications` виконує єдину повторну спробу лише для статики без
перевстановлення застосунків, зміни селектора чи перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи
назву проєкту, історію реєстрації, налаштування увімкнених стеків і простір
імен робочого простору. Базове ім'я каталогу не є запитом на перейменування.
Зупиніть стеки, що працюють або запускаються, перш ніж переміщати проєкт до
іншого каталогу релізу. Конфігурація перезавантажується з нового шляху під час
наступного запуску. Відхилений шлях залишає реєстрацію без змін. Для оновлень
використовуйте незмінний каталог релізу; інакше змінне символічне посилання
`current` може призвести до розбіжності між визначеннями процесів та
ідентифікаторами встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають роль
`viewer`; `startStack`, `stopStack` та `resumeInstalledStack` — `operator`; CRUD-операції проєкту
(`addProject`, `updateProject`, `removeProject`) та CRUD-операції стека
(`createStack`, `deleteStack`) — `admin`. Зміни цільового стану (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) також вимагають роль `admin`. Вони зберігають цільовий намір,
а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` та
`stopStack({ project, stack, review?, keepInfrastructure? })` використовують той самий суворий
булевий режим. Якщо параметр опущено або задано `false`, контейнери стека видаляються
після зупинки застосунків; `true` зберігає їх і право володіння ними. Рядки, числа та `null`
є недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу
кластера; його зміна робить перевірку недійсною. Підтверджена квитанція збереження фіксує
`keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`.
Публічне поле `stopOperation.keepInfrastructure` зберігає вибраний режим між оновленнями
сторінки та перезавантаженнями бекенду. Збереження залишає вибір релізу, але вимикає
автоматичний запуск застосунків — так само, як і повна зупинка. Воно не додає шляху
виконання лише для адміністратора і не надає ролі `viewer` дозволу на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції над зашифрованими секретами.

| Метод | Дія |
| ------ | ------ |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелічити ключі (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати та зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна взаємодія, використовується в
кластерному режимі).

| Метод | Дія |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати очікувані дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу на воркері позначений тестовий інцидент для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для вихідного тікета. Обидва методи навчальних тривог вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісний ідентифікатор |
| `acknowledgeReconciliation({proofs})` | Зарахувати збережені докази відносно прив'язаних до корисного навантаження доказів бази даних (лише сервісний ідентифікатор) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів і автентифіковані машини. Лише `service_role` може підтверджувати вивантажений пакет або зараховувати історичні докази. Адміністратори перевіряють та відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. За замовчуванням виконується інспекція. Для відновлення передайте `restore: true`. Контролер прив'язує кожен пакет до його автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Реплікація у продакшені використовує автентифіковане mesh-з'єднання майстра для отримання
пакетів `drainBuffer` від кожного підлеглого вузла. Майстер поглинає пакет перед викликом
`ackDrained`; очікувані записи залишаються доступними для повторної спроби до підтвердження.
Відхилені записи залишаються в очікуванні. Безповоротно відкинуті записи журналюються як
помилки й підтверджуються явно.

Під час діагностики реплікації перевіряйте очікувані записи, останнє
підтвердження, доступність вузла та журнали mesh-мережі.
Недоступне значення означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Дія |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ЦП хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує на один спільний збір даних, якщо кешований знімок застарів. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` повертає статистику ретрансляції авторизованим читачам та машинним вузлам на майстрі. Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик. Контролер підтверджує зафіксовані дані. Див. [докази реплікації](./cluster.md).

Адміністратор перевіряє перелік таблиць через `previewReset({ scope })` і підтверджує очищення через `resetHistory({ scope, review })`. Контролер записує квитанцію в тій самій транзакції. Отримайте її через `resetReceipt({ scope, review })`. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, тривала епоха, актуальність оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локально скласти повноваження та звільнити епоху цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі `viewer`/`operator`/`admin` або сервісного ідентифікатора площини керування.
Складання повноважень вимагає прав адміністратора. Колишні
методи анонімного голосування та пульсу (heartbeat) видалено. Спостереження за орендою не є
бар'єром ізоляції (fence) для віддалених ефектів; див. [координація кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити розподіленого трасування.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати кілька спанів |
| `getTrace({traceId})` | Одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / тривалістю / статусом / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Підсумок ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ----------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Перегляд у режимі лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл і масштабування |
| `admin`     | Лише `admin`                       | Довільне виконання, автоматизація, SSH, завершення роботи, секрети, зміна ролей |
| анонімний   | будь-хто з доступом до сокета      | `ping` та публічні ендпоїнти входу й сесій |

Методи одного й того ж сервісу можуть вимагати різних ролей:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача
  (`@Public({ auth: true })`) і працює з власною ідентичністю викликача
  — без обмеження лише для адміністраторів.
- `OmnitronProject.listProjects` — для viewer;
  `OmnitronProject.startStack` — для operator; `OmnitronProject.deleteStack`
  — для admin.

## Запити до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном — достатньо замінити URL
(`tcp://server:9700`).

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження має приймати запити зі зміщеним зсувом порту,
відкладаючи фонові завдання з побічними ефектами до явної верифікації,
експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Функція
відфільтровує суто фонові модулі без портів прослуховування або відкритої топології,
застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб зчитувачі метаданих та
звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик мутаційних методів через публічну площину TCP без
  RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише
  за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з
  резервної копії) можуть виконуватися хвилинами — віддавайте перевагу патерну
  «запустити й не чекати» (запустити виконання; опитувати статус) замість тривалого утримання RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй вихідній черзі (outbox). Відстежуйте доставку через зареєстрований вузол та його квитанції збереження.
- **Ставлення до `OmnitronSync` як до публічного API.** Це внутрішній механізм взаємодії
  між демонами. Його структура може змінюватися між релізами без
  попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає методи `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` і
`deployments`. Оператори можуть використовувати `previewTests`, щоб перевірити вибірку тестів на
запитаній ревізії проєкту перед початком збірки. Виконання збірки та стан артефактів відокремлені від історії
розгортань. Опис робочого процесу дивіться в розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` відкриває методи `available` і `list`, обидва доступні лише адміністраторам.
Перевіряйте доступність перед тим, як інтерпретувати порожній результат як доказ того, що жодної
операції не відбувалося. Журнал аудиту фіксує, хто запитував зміни в площині керування,
та їхні результати.

## Адміністрування консолі та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Детальніше про транзакції, аудит і відкликання дивіться в розділі [Доступ до консолі](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Детальніше про володіння, верифікацію хостів і обмежений двійковий ввід/вивід дивіться в розділі [Робочий простір SSH](./terminal.md). Обидва сервіси реєструються на головному вузлі (master); вони не є API для керування користувачами застосунку.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адміністратор + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована ідентичність сервісу mesh-мережі |

`OmnitronFiles` — це адміністративний API лише для головного вузла (master): `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та зчитування вмісту вимагають зазначення наміру аудиту.

`OmnitronFileNode.invoke` виконується на кожному вузлі та приймає типізований файловий протокол v1 лише для автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватний стейджинг і надійні квитанції запису. Це не RPC-проксі для браузера чи застосунку. Дивіться [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють право власності та допуск перед застосуванням ефекту. Їхні надійні
квитанції стають доступними контролеру після переривання транспорту.

`OmnitronProject` також координує рецензовані адитивні міграції PostgreSQL
за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегуючи блокування
записувачів (writer fencing) і надійне збереження результатів незалежному локальному
сервісу отримувача на Unix-сокеті `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
з `@omnitron-dev/omnitron/recovery-review`). Крім того, `OmnitronFlows`
відкриває `markNotificationsRead` (та `inboxFor` у `notifications`) поряд із
`OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій прочитання приватної
скриньки через Netron (`daemon.inbox_changed`). Мутації контейнерів у
`OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб
застаріла дія не могла вплинути на перестворений контейнер. Дивіться
[Рецензовані адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Дивіться також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Консоль](./console.md) — вебзастосунок використовує ті самі сервіси
