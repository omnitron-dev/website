---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон — назви, методи, ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Довідник сервісів {#services-reference}

Перегляньте ідентифікатор сервісу та кількість публічних методів для [індексованого вихідного коду](../reference/api-index.mdx) нижче. Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може робити клієнт. Локальний адміністратор і зареєстрований пір використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши приклад шляху
на вашу окремо отриману робочу копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції щодо отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання на рівні control-plane (статус); локальний адміністратор Unix (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (фактичні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + жива сесія користувача / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (читання) + operator (зміни) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміни) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Читання для viewer та зміни інвентарю для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Оператори переглядають графи та надсилають пропозиції кімнат. Адміністратори керують активаціями та доставками. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє квитанцію контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для зонда й квитанції піра. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Інвентар для viewer, керування контейнерами для operator, обмежені дії хоста та шлюзу |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Інвентар для viewer, операції з пакетами (bundle) для operator, відновлення, навчання (drills) та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або доказ, специфічний для церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + жива сесія користувача / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Читання та перегляд для viewer, запуск/зупинка для operator, керування реєстраціями для administrator, машинні облікові дані виконують протокол отримувача |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентар для viewer, тестовий попередній перегляд, журнали, збирання та атестація для operator, очищення (pruning) і перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор інстансу через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати для operator, інструменти в межах ходу (turn-scoped) та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання на рівні control-plane, обмежене відновлення та операції навчань (drill) лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Автентифікована статистика ретрансляції |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері доступна на контролерах, воркерах та автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень (step-down) адміністратора |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає свій фасад метрик, захищений ролями, та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer/control-plane (включно з `getStorageStatus`); `flush` для operator/control-plane; `cleanup` і `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` і `ready`, 5 детальних методів вимагають доступу читання control-plane |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з’єднання. Він звітує про виявлену відкритість як `auth.anonymous-surface`.

## Угода про іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують формат PascalCase `Omnitron<Subsystem>` без
суфікса версії. `Health@1.0.0` є винятком, і його не буде
перейменовано: цей ідентифікатор є власною версіонованою формою Netron, оголошеною в
`@omnitron-dev/titan-health` для кожного застосунку, що імпортує цей
модуль, тому `omnitron` не може його змінювати. Запитуйте його разом із
суфіксом.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується помилкою, демон записує в журнал ідентифікатори, які в нього є.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поруч із власними сервісами демона.
Назва в цьому списку не є доказом того, що це сервіс демона, а її відсутність
на цій сторінці не свідчить про прогалину.

Запитуйте сервіси через стандартний механізм інтерфейсів Netron:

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

## Огляд за сервісами {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Повні
типи параметрів і значень, що повертаються, дивіться в `src/services/<name>.rpc-service.ts`
і типах із `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень + доставлення для визначених оператором порогових значень (метрика
перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, updates})` | Оновити правило |
| `deleteRule({id})` | Видалити правило |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts()` | Поточні активні, невирішені сповіщення |
| `getSummary()` | Агреговані підрахунки (відкриті / підтверджені / вирішені) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Поновити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Отримати список власних активних сесій викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

Усі методи `signIn`, `validateToken`, `validateSession`, `refreshSession` і
`signOut` мають атрибут `allowAnonymous` (обліковими даними є ідентифікатор сесії / токен).
Методи `getActiveSessions` і `changePassword` позначено
`@Public({ auth: true })` — будь-який автентифікований викликач працює з
власною ідентичністю (не обмежено роллю `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання, відновлення та планування для баз даних.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зберегти `storage-objects` (явно вказаний бакет) або `tor-keys` одного стеку |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія, включно зі станом поза базами даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Фактичний бюджет передачі баз даних, результати розкладів, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Незавершені квитанції резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Переглянути збережені докази виконання після втрати володіння з боку бекенду; ніколи не відтворювати ефект повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Записати рішення адміністратора дозволити нову резервну копію, зберігаючи невідомий результат і обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; кожна зміна потребує ролі `admin`.

Ідентифікатор операції позначає одну спробу;
його повторне використання не виконує резервне копіювання чи відновлення знову. Прочитайте останню квитанцію
перед скасуванням або звіркою: змінену ревізію буде відхилено. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
скасовує записи в базі даних, уже застосовані під час відновлення. Звірка спостерігає за
зафіксованим ресурсом виконання; вона не може зробити висновок про успіх на основі відсутності процесу або
повторно відтворити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого актора
й точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див.
[перегляд невідомих резервних копій](./cli.md#backup-unknown-review) щодо онлайн/офлайн-допуску
та вимоги сумісності середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Сумісний доступ до застарілих записів операцій для окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє виконання: використовуйте робочий процес розгортання релізу/стека |
| `rollback({app, deployedBy?})` | Відхиляє виконання до внесення будь-яких змін; виберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення керованих Omnitron цілей у Docker та через SSH.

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
| `unsubscribe()` | Скасувати підписку, що належить з'єднанню, яке викликає метод |
| `getStats()` | Кількість підписників |

Усі три методи доступні для спостерігачів. Публікація є внутрішньою для демона.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Міжвузлові операції флоту: реєстрація вузлів, виведення з експлуатації (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Зведений стан / кількість вузлів |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Вивести робочі навантаження з вузла |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
операції зміни (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
`operator`. Планувальник фіксує локальну активність (liveness) у межах власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки справності — виконує перевірки HTTP / TCP / БД за запитом.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis / тощо |
| `checkAll()` | Повний звіт про справність платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар розгорнутої інфраструктури, керування контейнерами та вхідний трафік (ingress), що належить хосту.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Отримати останні рядки журналу одного контейнера |
| `startContainer({container})` | Запустити керований контейнер |
| `stopContainer({container})` | Зупинити керований контейнер |
| `removeContainer({container})` | Видалити керований контейнер |
| `reviewStack` | Перевірити наявну інфраструктуру стека для збереження без узгодження стану |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, журналів або облікових даних |
| `selectGatewayModule` | Перевірити та вибрати переглянутий Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на ingress або прочитати налаштований/фактичний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевіркою поколінь (generation checks) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або скасувати перехоплення (takeover), використовуючи очікуване покоління |
| `recoverHostIngress` | Відновити перервану публікацію ingress |

Спостерігачі можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів
потребують ролі оператора або адміністратора. Дані підключення, розгортання інфраструктури,
інспектування хоста та вибір шлюзу доступні операторам, адміністраторам та автентифікованим
машинам. Налаштування ingress, відкат перехоплення та відновлення вимагають `admin`
або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки журналу |
| `listDeployments({namespace?})` | Список розгортань (deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується через `omnitron k8s ...`. Кожен метод вимагає `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до журналів та потокове читання.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати журнали |
| `getLogStats()` | Статистика розміру та ротації журналів для кожного застосунку |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів, починаючи з найстаріших (за замовчуванням 100) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
фільтр повнотекстового пошуку називається `search`, а не `grep`, і `streamLogs`
працює за принципом опитування — він повертає сторінку, що закінчується поточним моментом,
а не тримає підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes` для перевірки зареєстрованої машини, перегляду історії її справності або керування її програмним забезпеченням. Порядок операцій див. у розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Інше | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Історичне відновлення (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчальне відпрацювання доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу (passive stage) | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включає механізм смуг доступності (uptime-bar), який вебзастосунок використовує
для відображення зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та shell, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` та стабільні ідентифікатори запуску (run ID), згенеровані клієнтом, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Зміни мають фіксувати намір в аудиті перед набуттям чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити переглянуте визначення, зберігаючи його ID та історію запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Перелічити всі зареєстровані визначення |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують свої поточні цілі, а запуски — цілі, зафіксовані під час допуску. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Захопити переглянутий запит один раз або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити з переглянутої контрольної точки, зберігаючи завершену роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без відправлення команд, зберігаючи збіжність цілі або невідомий результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт зі стабільним run-ID |
| `cancelRun({runId})` | Запитати скасування та дочекатися завершення належного виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кожному кроку та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не включають вивід кроків і параметри |

Докладніше про обмеження виконання, перевірку ревізій, скасування та відновлення після збоїв див. у розділі [Автоматизація Xec](./automation.md). Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Перевірений резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають свідчення про встановлення та власника окремо від збереженого визначення. Див. [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованим середовищем (sandbox) для неперевіреного коду агентів.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступна лише для адміністратора (`admin`): вона збирає декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Вона повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Методи для ролі спостерігача (`viewer`) `getTopology` і `getTopologyWorkspace` повідомляють джерело декларації, час збирання та попередження щодо покриття без імпорту коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція рівня `viewer`. Вона порівнює збережені хеші архівів і розміри в байтах із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог `OmnitronDaemon.inspectInstalledArtifacts({ names })` приймає канонічні ключі інвентаризації власника й допускає користувачів із правами читання, а також автентифіковані сервісні ідентифікатори кластера. Обидві операції працюють лише на читання, обмежені за ресурсами й відсутні в періодичному опитуванні стану. Див. [докази релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція рівня `viewer`. Вона повертає перевірки передумов із часовими мітками, заплановані зміни та явне неперевірене покриття без підготовки інфраструктури чи імпорту початкових завантажувачів застосунків. Імпортовані імена конфігурацій розв’язуються в ту саму область виконання, що й Start; звіт зберігає публічні імена проєкту та стека. Одночасні запити на читання спільно використовують поточну перевірку, що вже виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу для кожного вузла.

| Категорія методів | Методи |
| --------------- | ------- |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки проєкту й топологія | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення на вузлі-отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передавання на вузлі-отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочого простору. Базова назва каталогу не є запитом на перейменування. Зупиніть запущені або такі, що запускаються, стеки перед переміщенням проєкту до іншого каталогу релізу. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Для оновлень використовуйте незмінний каталог релізу; інакше змінне символьне посилання `current` може призвести до розбіжності між визначеннями процесів та ідентифікаторами встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; CRUD-операції для проєктів (`addProject`, `updateProject`, `removeProject`) і стеків (`createStack`, `deleteStack`) — `admin`. Мутації цільової топології (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і
`stopStack({ project, stack, review?, keepInfrastructure? })` використовують той самий суворий булевий режим. Якщо параметр опущено або задано `false`, контейнери стека видаляються після зупинки застосунків; `true` зберігає їх і володіння ними. Рядки, числа та `null` є недійсними. Цей режим входить до дайджесту перевірки, плану вузла та підписаного дозволу кластера; його перемикання робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` переносить вибраний режим між перезавантаженнями сторінки та бекенду. Збереження інфраструктури не змінює вибір релізу, але вимикає автоматичний запуск застосунків, так само як і повна зупинка. Воно не додає шляху виконання лише для адміністраторів і не надає ролі `viewer` дозволу на зміни.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції для зашифрованих секретів.

| Метод | Ефект |
| ------ | ------ |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелічити ключі (значення приховані) |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна взаємодія, використовується в кластерному режимі).

| Метод | Ефект |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Витягнути очікувані дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу на воркері позначений тестовий інцидент для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для початкового тікета. Обидва методи навчальної тривоги вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити те, що сторона виклику надійно прийняла |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісний ідентифікатор |
| `acknowledgeReconciliation({proofs})` | Погасити збережені докази за прив’язаними до корисного навантаження доказами бази даних (лише сервісний ідентифікатор) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтвердити витягнутий пакет або погасити історичні докази. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Типово виконується перевірка. Передайте `restore: true` для відновлення. Контролер прив’язує кожен пакет до його автентифікованого з’єднання вузла. Усі ролі читання в Console та автентифікована машина можуть викликати `getSyncStatus`.

Промислова реплікація використовує автентифіковане mesh-з’єднання головного вузла, щоб забирати пакети `drainBuffer` із кожного підлеглого вузла. Головний вузол приймає пакет перед викликом `ackDrained`; очікувані записи залишаються доступними для повторної спроби до підтвердження. Відхилені записи залишаються в очікуванні. Безповоротно відкинуті записи записуються в журнал як помилки та підтверджуються явно.

Під час діагностики реплікації перевіряйте очікувані записи, останнє підтвердження, доступність вузла та журнали mesh-мережі. Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентаризація хоста.

| Метод | Ефект |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU хоста, пам’ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже зчитування очікує на один спільний збір, коли кешований знімок застарів. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` повертає статистику ретрансляції авторизованим читачам і машинним вузлам-учасникам на головному вузлі. Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик. Контролер підтверджує зафіксовані дані. Див. [докази реплікації](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду PostgreSQL.

| Метод | Ефект |
| --- | --- |
| `getClusterState()` | Повноваження, причина, довговічна епоха, свіжість оренди, спостережуваний лідер і кількість вузлів-учасників |
| `stepDown()` | Локально знизити роль і звільнити епоху цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену свіжу оренду |

Усі операції читання вимагають ролі `viewer`/`operator`/`admin` або сервісного ідентифікатора площини керування. Зниження ролі (`stepDown`) вимагає адміністратора. Колишні анонімні методи голосування та heartbeat були видалені. Спостереження оренди не є бар’єром ізоляції для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити розподілених трасувань.

| Метод | Ефект |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати кілька спанів |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / тривалістю / статусом / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Підсумок ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспекція лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл + масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, вимкнення, секрети, зміна ролей |
| anonymous   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесій |

Методи одного й того самого сервісу можуть відрізнятися за необхідною роллю:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого абонента
  (`@Public({ auth: true })`), працюючи з власним ідентифікатором того, хто викликає метод,
  — без обмеження лише для `admin`.
- `OmnitronProject.listProjects` вимагає `viewer`;
  `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack`
  — `admin`.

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

Той самий код працює з віддаленим демоном, якщо замінити URL (`tcp://server:9700`).

## Антипатерни {#anti-patterns}

- **Виклик методів, що змінюють стан, через публічну площину TCP без RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише за належної автентифікації.
- **Тривалі виклики по RPC.** Деякі методи (розгортання, відновлення з резервної копії) можуть виконуватися хвилинами — надавайте перевагу патернам «запустив і забув» (запустіть виконання та опитуйте статус) замість тривалого утримання RPC-з’єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй вихідній черзі (`outbox`). Відстежуйте доставку через зареєстрований вузол та його квитанції збереження.
- **Сприйняття `OmnitronSync` як публічного API.** Це внутрішній механізм взаємодії між демонами. Його структура може змінюватися між релізами без попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає методи `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та
`deployments`. Оператори можуть використовувати `previewTests`, щоб переглянути вибірку тестів для
потрібної ревізії проєкту перед запуском збірки. Виконання збірки та стан артефактів відокремлені від історії
розгортань. Докладніше про робочий процес див. у розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає методи `available` та `list`, обидва доступні лише адміністраторам.
Перевіряйте доступність перед тим, як інтерпретувати порожній результат як доказ того, що жодна
операція не виконувалася. Журнал аудиту фіксує, хто запитував зміни
площини керування, а також їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Докладніше про транзакції, аудит і відкликання сесій див. у розділі [Доступ до Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Докладніше про володіння, верифікацію хоста й обмежений двійковий ввід-вивід див. у розділі [Робочий простір SSH](./terminal.md). Обидва сервіси зареєстровані на master-вузлі; вони не є API для керування користувачами застосунку.


## Сервіси файлового робочого простору {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адміністратор + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована ідентичність сервісу mesh-мережі |

`OmnitronFiles` — це адміністраторський API, доступний лише на master-вузлі: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; операції зміни та читання вмісту потребують наміру аудиту.

`OmnitronFileNode.invoke` виконується на кожному вузлі й приймає типізований файловий протокол v1 лише від автентифікованих сервісних вузлів площини керування. Він реалізує доступ на рівні ОС, приватний стейджинг і довговічні квитанції запису. Це не проксі-сервер RPC для браузера чи застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють володіння та допуск перед застосуванням змін. Їхні довговічні
квитанції залишаються доступними контролеру після переривання транспорту.

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд напряму відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
