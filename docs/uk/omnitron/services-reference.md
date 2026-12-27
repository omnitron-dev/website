---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон: назви, методи та ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Довідник сервісів {#services-reference}

Знайдіть ідентифікатор сервісу та кількість публічних методів для [проіндексованих вихідних кодів](../reference/api-index.mdx) нижче. Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол-учасник використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Перевірте цю сторінку повторно з кореневого каталогу репозиторію вебсайту, замінивши приклад шляху на ваш окремо отриманий робочий каталог вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу стану Titan, а потім порівнює їх із таблицею. Див. [інструкції щодо отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий індекс {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типові) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання на рівні панелі керування (статус); локальний Unix-адміністратор (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (ефективні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія користувача / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (читання) + operator (зміна) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішані (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміна) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | читання для viewer і зміни інвентарю для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Оператори переглядають графи та надсилають пропозиції кімнат. Адміністратори керують активаціями та доставками. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє квитанцію контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для перевірки вузлом-учасником і квитанції. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Інвентар для viewer, керування контейнерами для operator, обмежені дії хоста та шлюзу |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Інвентар для viewer, операції з пакетами для operator, відновлення, тренування та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє зареєстровану ідентичність, підпис або доказ, специфічний для церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія користувача / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Читання та перегляд для viewer, запуск/зупинка для operator, адміністратор керує реєстраціями, перезавантаженнями локального шлюзу та протоколом отримувача з машинними обліковими даними |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентар для viewer, попередній перегляд тестів, журнали, збирання та атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор інстансу через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати для operator, інструменти в межах ходу та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання на рівні панелі керування, обмежене відновлення та тренувальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Автентифікована статистика ретрансляції |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері надається на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та передача повноважень адміністратором |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішані — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає захищений ролями фасад метрик та імпортує сервіс стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer / на рівні панелі керування (включно з `getStorageStatus`); `flush` для operator / на рівні панелі керування; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` та `ready`, 5 детальних методів вимагають доступу на читання на рівні панелі керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого підключення. Він повідомляє про виявлену відкритість як `auth.anonymous-surface`.

## Угода про іменування {#naming-convention}

Більшість ідентифікаторів сервісів мають формат PascalCase `Omnitron<Subsystem>` без суфікса версії. `Health@1.0.0` є винятком, і його не планується перейменовувати: цей ідентифікатор є власною версіонованою формою Netron, оголошеною в `@omnitron-dev/titan-health` для кожного застосунку, що імпортує модуль, тому omnitron не може його змінювати. Запитуйте його разом із суфіксом.

## Що містить `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується невдачею, демон записує до журналу ідентифікатори, які він має.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють власні сервіси в тому самому реєстрі Netron. Застосунок може зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність імені в цьому списку не свідчить про те, що це сервіс демона, а його відсутність на цій сторінці не означає прогалину в документації.

Запитуйте сервіси через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок виконують під капотом саме це. Типізовані клієнтські інтерфейси публікуються з підшляху `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); інші сервіси можна запитувати нетипізовано через `queryInterface(serviceId)`.

## Зведення за сервісами {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Повні типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts` та типах із `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для визначених оператором порогів (метрика перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, updates})` | Оновити правило |
| `deleteRule({id})` | Видалити правило |
| `getEvents({ruleId?, status?, limit?})` | Події спрацювання сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts()` | Активні, невирішені сповіщення на цей момент |
| `getSummary()` | Зведена кількість (відкриті / підтверджені / вирішені) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Подовжити строк дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Перелічити власні активні сесії ініціатора виклику |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` та `signOut` мають атрибут `allowAnonymous` (обліковими даними є ідентифікатор сесії або токен). `getActiveSessions` і `changePassword` мають `@Public({ auth: true })` — доступні будь-якому автентифікованому ініціатору виклику та працюють із його власною ідентичністю (не обмежені роллю admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Одноразова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зробити знімок `storage-objects` (із явно вказаним бакетом) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервну копію кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія включно зі станом поза базами даних |
| `listBackups({database?})` | Перелічити доступні резервні копії |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Ефективний бюджет передачі баз даних, результати розкладів, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Очікувані квитанції резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Запитати скасування точної перевіреної ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати володіння бекендом; ніколи не повторює дію |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нове резервне копіювання, зберігаючи невідомий результат і обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) обмежені роллю `viewer`; кожна операція зміни вимагає ролі `admin`.

Ідентифікатор операції визначає одну спробу; його повторне використання не запускає резервне копіювання чи відновлення знову. Прочитайте останню квитанцію перед скасуванням або звіркою: змінена ревізія відхиляється. Скасування може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не скасовує записи в базу даних, уже застосовані під час відновлення. Звірка досліджує зафіксований ресурс виконання; вона не може вивести успіх за відсутністю процесу чи повторно запустити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого виконавця та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див. [перегляд невідомих резервних копій](./cli.md#backup-unknown-review) щодо онлайн- та офлайн-допуску й вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ сумісності до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє запит: використовуйте робочий процес розгортання релізу або стека |
| `rollback({app, deployedBy?})` | Відхиляє запит до будь-яких змін; оберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням наявності артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як свідчення виконаного розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron у Docker та через SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Просканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується на неї для отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи доступні для користувачів із правом перегляду. Публікація подій є внутрішньою функцією демона.

Типізовані константи каналів та корисні навантаження подій експортуються з
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Міжвузлові операції з парком вузлів: реєстрація вузлів, виведення навантаження (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Зведений стан / кількість |
| `registerNode(registration)` | Додати вузол до парку |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Вивести робочі навантаження з вузла |

Операції читання (`listNodes`, `getNode`, `getSummary`) перевіряють роль `viewer`;
операції зміни стану (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
роль `operator`. Планувальник фіксує локальну активність (liveness) відповідно до власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки стану — виконує HTTP-, TCP- та БД-перевірки на вимогу.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентаризація розгорнутої інфраструктури, керування контейнерами та вхідним трафіком (ingress), яким володіє хост.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні оточення, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container})` | Запустити керований контейнер |
| `stopContainer({container})` | Зупинити керований контейнер |
| `removeContainer({container})` | Видалити керований контейнер |
| `reviewStack` | Перевірити інфраструктуру наявного стека для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, журналів або облікових даних |
| `selectGatewayModule` | Перевірити та обрати перевірений Lua-модуль на збереженому шлюзі в межах зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на вхідний трафік (ingress) або зчитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та валідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевіркою покоління (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення за очікуваним поколінням |
| `recoverHostIngress` | Відновити перервану публікацію ingress |

Користувачі з правом перегляду можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів
потребують ролі оператора або адміністратора. Деталі підключення, розгортання інфраструктури,
інспекція хоста та вибір шлюзу доступні операторам, адміністраторам та автентифікованим
машинам. Налаштування ingress, відкат перехоплення та відновлення вимагають ролі `admin`
або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Останні рядки журналів |
| `listDeployments({namespace?})` | Список розгортань (Deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується через `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити та потокова передача журналів.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати журнали |
| `getLogStats()` | Статистика розміру та ротації журналів за застосунками |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів від найстаріших до найновіших (за замовчуванням 100) |

Команда `omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що для
повнотекстового фільтра використовується параметр `search`, а не `grep`, а `streamLogs`
працює за принципом опитування — він повертає сторінку до поточного моменту і не
утримує відкриту підписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes` для перевірки зареєстрованої машини, перегляду історії її стану або керування її програмним забезпеченням. Порядок операцій описано в розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентаризація | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Інше | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-мережа та телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Відновлення історичних даних (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчальна перевірка доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Пасивне відновлення етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм шкали безвідмовної роботи (uptime bar), який вебзастосунок використовує
для відображення зелених, жовтих і червоних смужок доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація на базі Xec та оболонки, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` та стабільні ідентифікатори запусків, згенеровані стороною виклику, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Операції зміни стану повинні зафіксувати намір аудиту перед виконанням.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити перевірене визначення зі збереженням його ID та історії запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Отримати список усіх зареєстрованих визначень |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують поточні цілі, а запуски — цілі, зафіксовані на етапі допуску. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Одноразово взяти в роботу перевірений запит або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити виконання з перевіреної контрольної точки, зберігаючи завершену роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити квитанції віддаленого запуску без надсилання команд, фіксуючи сходження цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ідентифікатора запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення підконтрольного виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кожному кроку та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містять виводу кроків і параметрів |

Детальніше про обмеження виконання, перевірку ревізій, скасування та відновлення після збоїв дивіться в розділі [Автоматизація Xec](./automation.md). Крок типу `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та відносний до пакета скомпільований вхідний файл. Перевірений резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають зафіксовані свідчення про встановлення та власника окремо від збереженого визначення. Дивіться [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованою пісочницею для недовіреного коду агентів.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступна лише для адміністратора: вона фіксує декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Вона повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Методи `getTopology` і `getTopologyWorkspace` для ролі `viewer` повідомляють про джерело декларації, час фіксації та попередження щодо покриття без імпортування коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` є явною операцією для ролі `viewer`. Вона порівнює хеші та кількість байтів збережених архівів із каталогом релізів, повідомляє про змінені встановлені точки входу й метадані збірки фреймворку та ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає читачів-людей і автентифіковані сервісні ідентифікатори кластера. Обидві операції працюють лише в режимі читання, обмежені за ресурсами й відсутні в опитуванні стану. Див. [докази релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` є операцією для ролі `viewer`. Вона повертає перевірки попередніх умов із позначками часу, заплановані зміни та явне неперевірене покриття без підготовки інфраструктури чи імпортування коду початкового завантаження застосунків. Імпортовані імена конфігурації розв'язуються в ту саму область видимості середовища виконання, що й під час запуску (Start); звіт зберігає публічні імена проєкту та стека. Одночасні читачі спільно використовують поточну незавершену перевірку. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, керування власністю інфраструктури та повузлові квитанції життєвого циклу.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки проєкту та топологія | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільова робоча область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Власність інфраструктури | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення на вузлі-отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передавання на вузлі-отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` доступна лише для адміністратора. Без параметра `review` вона виконує попередній перегляд локального перезавантаження шлюзу з робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git відносно змонтованого чекаута та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передавання повернутого 64-символьного дайджесту SHA-256 `review` застосовує саме цей перехід і записує подію аудиту `project.infrastructure.reload-gateway` без фіксації локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидві доступні лише для адміністратора) координують перевірене відновлення після відхиленого прямого завантаження до шлюзу. `reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий селектор, поточне покоління обслуговування та докази відмови під орендою хоста, повертаючи `{ gatewayReview }`. Передавання `gatewayReview` до `retryPublishedApplications` виконує одну повторну спробу лише для статичних ресурсів без перевстановлення застосунків, зміни селектора чи перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування ввімкнених стеків та простір імен робочої області. Базове ім'я каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перед переміщенням проєкту до іншого каталогу релізу. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Використовуйте незмінний каталог релізу для оновлень; інакше змінне символічне посилання `current` може призвести до розбіжності між визначеннями процесів та ідентифікаторами встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; CRUD-операції проєктів (`addProject`, `updateProject`, `removeProject`) та CRUD-операції стеків (`createStack`, `deleteStack`) — `admin`. Зміни цільової конфігурації (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають ролі `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочої області](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і `stopStack({ project, stack, review?, keepInfrastructure? })` використовують однаковий суворий булевий режим. Якщо значення не вказано або передано `false`, контейнери стека видаляються після зупинки застосунків; значення `true` зберігає їх та їхню власність. Рядки, числа та `null` є недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його перемикання робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` переносить вибраний режим крізь перезавантаження сторінки та бекенду. Збереження залишає вибір релізу, але вимикає автоматичний запуск застосунків, як і повна зупинка. Воно не додає шляху виконання лише для адміністратора й не надає ролі `viewer` дозволу на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції для зашифрованих секретів.

| Метод | Дія |
| ----- | --- |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелічити ключі (значення приховані) |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (між сервісами, використовується в кластерному режимі).

| Метод | Дія |
| ----- | --- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати дані синхронізації, що очікують обробки |
| `issueAlertDrill()` | Поставити в чергу маркований тестовий інцидент на воркері для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для вихідного тікета. Обидва методи навчальних тривог вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити те, що ініціатор виклику надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісний ідентифікатор |
| `acknowledgeReconciliation({proofs})` | Врегулювати збережені докази за прив'язаними до корисного навантаження доказами бази даних (лише сервісний ідентифікатор) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтвердити отриманий пакет або врегулювати історичні докази. Адміністратори інспектують і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Інспектування є поведінкою за замовчуванням. Передайте `restore: true` для відновлення. Контролер прив'язує кожен пакет до його автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Продакшн-реплікація використовує автентифіковане mesh-з'єднання майстра для витягування пакетів `drainBuffer` із кожного підлеглого вузла (slave). Майстер приймає пакет перед викликом `ackDrained`; записи в очікуванні залишаються доступними для повторної спроби до підтвердження. Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи записуються в журнал як помилки та підтверджуються явно.

Під час діагностики реплікації перевіряйте записи в очікуванні, останнє підтвердження, доступність вузла та журнали mesh-мережі. Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Дія |
| ----- | --- |
| `getSnapshot({ fresh? }?)` | ЦП хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує на один спільний збір даних, коли кешований знімок застарів. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` повертає статистику ретрансляції авторизованим читачам і машинним вузлам на майстрі. Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик. Контролер підтверджує зафіксовані дані. Див. [докази реплікації](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований у кластері контролер додатково повідомляє про свою оренду PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, довговічна епоха, свіжість оренди, спостережуваний лідер і кількість однорангових вузлів |
| `stepDown()` | Локально понизити статус і звільнити епоху цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену свіжу оренду |

Усі операції читання вимагають ролі `viewer`/`operator`/`admin` або сервісного ідентифікатора площини керування. Пониження статусу (`stepDown`) вимагає прав адміністратора. Колишні анонімні методи голосування та heartbeat були видалені. Спостереження за орендою не є бар'єром (fence) для віддалених ефектів; див. [координація кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Прийом і запит розподілених трасувань.

| Метод | Дія |
| ----- | --- |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати багато спанів |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / тривалістю / статусом / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Підсумок ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ----------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспектування лише для читання |
| `operator`  | `operator`, `admin`                | Керування життєвим циклом + масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, завершення роботи, секрети, зміна ролей |
| anonymous   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть вимагати різних ролей:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого ініціатора виклику
  (`@Public({ auth: true })`), працюючи з власною ідентичністю ініціатора
  — без обмеження правами `admin`.
- `OmnitronProject.listProjects` вимагає ролі `viewer`;
  `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack`
  — `admin`.

## Запит до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном, якщо замінити URL
(`tcp://server:9700`).

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження повинен приймати запити зі зміщенням порту,
відкладаючи фонові завдання з побічними ефектами до явної верифікації,
експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Він
відфільтровує суто фонові модулі без портів прослуховування чи відкритої топології,
застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб зчитувачі метаданих та
звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик методів, що змінюють стан, через публічну площину TCP без
  RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх
  лише за умови належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з резервної
  копії) можуть виконуватися хвилинами — надавайте перевагу патернам fire-and-forget
  (запустіть виконання; опитуйте статус) замість тривалого утримання RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй черзі вихідних повідомлень (outbox). Відстежуйте доставку через зареєстрований вузол та його квитанції збереження.
- **Ставлення до `OmnitronSync` як до публічного API.** Це внутрішній механізм взаємодії
  між демонами. Його структура може змінюватися між релізами без
  попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та
`deployments`. Оператори можуть використовувати `previewTests` для перегляду вибірки тестів на
запитаній ревізії проєкту перед початком збирання. Виконання збирання та стан артефактів відокремлені від історії
розгортань. Докладніше про робочий процес дивіться у [Релізи та верифікація](./releases.md).

`OmnitronAudit` відкриває `available` та `list`, обидва доступні лише для адміністраторів.
Перевіряйте доступність перед тим, як інтерпретувати порожній результат як доказ того, що жодної
операції не відбувалося. Журнал аудиту фіксує, хто ініціював зміни в площині керування,
а також їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Докладніше про транзакції, аудит і відкликання дивіться у [Доступ до Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Докладніше про права власності, верифікацію хоста та обмежений бінарний I/O дивіться у [Робочий простір SSH](./terminal.md). Обидва сервіси реєструються на головному вузлі; вони не є API для керування користувачами застосунку.


## Сервіси файлового робочого простору {#file-workspace-services}

| Файл | ID сервісу | Методи | Обмеження за роллю |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адмін + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована ідентичність сервісу в mesh-мережі |

`OmnitronFiles` — це API адміністратора лише для головного вузла: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; операції зміни та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode.invoke` виконується на кожному вузлі та приймає типізований файловий протокол v1 лише для автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватне проміжне розміщення та надійні квитанції запису. Це не проксі для браузера чи RPC застосунку. Дивіться [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування на стороні отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють права власності та допуск перед застосуванням змін. Їхні надійні
квитанції доступні контролеру після переривання транспорту.

## Дивіться також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` + модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
