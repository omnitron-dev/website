---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Справочник сервисов {#services-reference}

Найдите идентификатор сервиса и количество публичных методов для [индексированного исходного кода](../reference/api-index.mdx) ниже. Роли, ограничения транспорта и включённые модули определяют, какие вызовы может выполнять клиент. Локальный администратор и зарегистрированный пир используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Перепроверьте эту страницу из корня репозитория веб-сайта, заменив пример пути
на вашу отдельно полученную локальную копию исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки состояния Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Быстрый указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям (типичное) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение плоскости управления (статус); локальный Unix-администратор (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (эффективные права) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отчёты о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанное (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Чтение для viewer, инвентарь и удержания размещения для operator (`drainNode`/`resumeNode`), офлайн-освобождение для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы выполняют предпросмотр графов и отправляют предложения комнат. Администраторы управляют активациями, доставками и отчётами о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет подтверждение получения от принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированный идентификатор сервиса и допуск передачи для проверки пира и подтверждения получения. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Наблюдение за инвентарём и хранилищем для viewer, управление контейнерами для operator, допуск хранилища плоскости управления, ограниченные действия на хосте и шлюзе |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Инвентарь для viewer, операции с бандлами для operator, восстановление, учения, системные переходы и обновление пар пользовательских менеджеров Linux для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет свой зарегистрированный идентификатор, подпись или специфическое для церемонии доказательство. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Чтение и проверки остановки для viewer; жизненный цикл, проверки запуска и проверки релизов для operator; администратор управляет регистрациями, проверками хоста/миграции/размещения, локальными перезагрузками шлюза, подготовленными миграциями релизов, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, журналы, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия комнаты для operator, инструменты с областью видимости хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и добровольный уход администратора |

Плюс основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанное — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой защищённый ролями фасад метрик и импортирует сервис проверки состояния Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | чтение для viewer/плоскости управления (включая `getStorageStatus`); `flush` для operator/плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение к плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Он сообщает о наблюдаемой доступности как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют форму `Omnitron<Subsystem>` в PascalCase без
суффикса версии. `Health@1.0.0` — исключение, и переименовывать его не планируется:
этот идентификатор имеет собственную версионированную форму Netron, объявленную
в `@omnitron-dev/titan-health` для каждого приложения, импортирующего этот
модуль, поэтому он не подлежит изменению со стороны omnitron. Запрашивайте его вместе с суффиксом.

## Что содержит список `availableServices` {#what-availableservices-lists}

Когда `query_interface` завершается ошибкой, демон записывает в журнал имеющиеся у него идентификаторы.
Этот список является **надмножеством** этой страницы: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не доказывает, что это сервис демона, а его отсутствие
на этой странице не свидетельствует о пропуске.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Именно это CLI и веб-приложение делают под капотом. Типизированные клиентские
интерфейсы для сервисов демона публикуются из
`@omnitron-dev/omnitron/dto/services` (включая `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
и другие); приватные внутренние IPC-сервисы демона и guardian на выделенных локальных
Unix-сокетах (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) не публикуются на общей шине демона.

## Сводка по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts`
и импортируемых там типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для пороговых значений, заданных оператором (метрика
превышает значение, приложение упало N раз и т. п.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный параметр `expectedRevision` защищает от конкурентных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным параметром `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId})` | Отметить как подтверждённое (подтвердивший пользователь определяется из аутентифицированной сессии) |
| `getActiveAlerts({limit?, inboxFor?})` | Активные, неразрешённые оповещения (передайте `inboxFor` для отображения состояния прочтения для конкретного пользователя) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении уведомлений во входящих пользователя (`viewer`+) |
| `getSummary()` | Сводные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выдача JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT и идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Получить список собственных активных сессий вызывающего |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` помечены как `allowAnonymous` (учётными данными выступает идентификатор сессии или токен).
`getActiveSessions` и `changePassword` имеют декоратор
`@Public({ auth: true })` — доступны любому аутентифицированному вызывающему для работы
со своей собственной учётной записью (без требования прав администратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование по расписанию.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Снять резервную копию `storage-objects` (с явным указанием бакета) или `tor-keys` одного стека |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование по расписанию |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи данных для баз данных, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие квитанции операций резервного копирования и восстановления, включая рассмотренные неизвестные резервные копии |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точной рассмотренной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не воспроизводит эффект операции повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование с сохранением неизвестного исхода и ограничения на восстановление; доступно начиная с 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роль
`viewer`; любая мутация требует роль `admin`.

Идентификатор операции определяет одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте последнюю квитанцию
перед отменой или сверкой: при изменившейся ревизии запрос будет отклонён. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые при восстановлении. Сверка отслеживает
зафиксированный ресурс выполнения; она не может сделать вывод об успехе по отсутствующему процессу или
повторно выполнить неподтверждённую операцию. Административное рассмотрение фиксирует аутентифицированного субъекта
и точную ревизию; оно не сертифицирует архив и не останавливает исполнитель. Подробнее об онлайн/офлайн-допуске
и требовании совместимости среды выполнения смотрите в разделе
[рассмотрение неизвестной резервной копии](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций по отдельным приложениям.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релиза или стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются свидетельством наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron через Docker и SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Сканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается на неё для
обновления интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удалить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода допускают наблюдателей. Публикация является внутренней для демона.

Типизированные константы каналов и полезные нагрузки событий экспортируются из
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — включая `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, а также типы `DaemonEvent<T>` и `EventChannel`):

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

Межузловые операции с парком узлов: регистрация узлов, дренирование (вывод из размещения), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Проверить один узел |
| `getSummary()` | Сводное состояние здоровья и счётчики |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить или понизить роль узла |
| `drainNode({nodeId})` | Установить запрет размещения эндпоинтов (`{ success, drainRevision }`); запущенные процессы продолжают работать |
| `resumeNode({nodeId, drainRevision})` | Снять запрет размещения, если у узла есть свежий heartbeat (`<= 30s`) и совпадающий `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Снять запрет размещения на автономном узле и пометить его как offline (`admin`) |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
обновления инвентаря и запреты размещения (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) —
роль `operator`; `releaseOfflineNode` требует роль `admin`. Планировщик фиксирует локальную доступность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняет проверки HTTP / TCP / БД по требованию.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis и т. д. |
| `checkAll()` | Полный отчёт о работоспособности платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и хостовый ingress.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers({owner?}?)` | Все управляемые контейнеры (необязательный фильтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Получить последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека для сохранения без её согласования (reconciliation) |
| `provisionStack` / `inspectHostServices` | Согласовать или проверить инфраструктуру на исполняющем хосте |
| `observeHostStartup` | Опросить выбранные хостовые юниты без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверить и выбрать рассмотренный Lua-модуль на сохранённом шлюзе в рамках остановки получателя (recipient stop) |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное/наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверкой поколений |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват владения с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |
| `observeStorage` / `storageActivity` | Прочитать локальные запасы хранилища, лимиты монтирования (`readyDecline?`) и активные/приостановленные пакетные резервирования хранилища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Проверить, зарезервировать, отправить и урегулировать ограниченные пакетные тикеты хранилища контроллера (`CONTROL_PLANE_ROLES`); поддерживает `observedSettlement: true`, привязку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свежий запрос после записи `settleStorage({ ticket, outcome, snapshot?, recovery? })` и невостребованный отзыв через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Наблюдатели могут читать инвентарь и логи. Запуск, остановка и удаление контейнеров
требуют роли оператора или администратора. Данные подключения, развёртывание, инспекция
хоста и выбор шлюза допускают операторов, администраторов и аутентифицированные
машины. Настройка ingress, откат перехвата владения и восстановление требуют `admin`
или `service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Последние строки логов |
| `listDeployments({namespace?})` | Список развёртываний |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Постепенный перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется через `omnitron k8s ...`. Каждый метод требует `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковое чтение логов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация логов |
| `getLogStats()` | Размер логов по приложениям и статистика ротации |
| `getIngestionStats()` | Общее количество принятых / отброшенных записей и глубина буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Последние `tail` записей, от старых к новым (по умолчанию 100) |
| `readLocalLaunchLogs({handles, ...})` | Постраничное чтение локальных для получателя строк базы данных `logs` (`nodeId IS NULL`) для подтверждённых дескрипторов и окна запуска (`service_role`) |

`omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
фильтр полнотекстового поиска называется `search`, а не `grep`, и `streamLogs` работает
в режиме опроса — он возвращает страницу, заканчивающуюся текущим моментом, и не держит
подписку открытой.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, просмотра истории её работоспособности или управления установленным на ней программным обеспечением. Порядок операций см. в разделе [Доставка и восстановление для Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентарь | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Историческое восстановление (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Обновления пар user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемое раскатывание бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (раскрывает `preflightSelectionRevision` в `KernelRolloutTarget`) |

Включает механизм шкалы времени безотказной работы, который веб-приложение использует
для отрисовки зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый контракт надёжного выполнения. Все методы требуют `admin`; пользовательская сессия повторно проверяется на границе сервиса. Мутации должны записывать намерение аудита до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определить конвейер |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение с сохранением его ID и истории запусков |
| `getPipeline({id, workspace?})` | Прочитать один конвейер, его ревизию и возможность условного обновления |
| `listPipelines(query?)` | Список зарегистрированных определений (необязательный запрос пагинации/фильтрации) |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют текущие цели, а запуски — цели, зафиксированные при допуске. |
| `deletePipeline({id})` | Удалить конвейер |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Захватить проверенный запрос один раз или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить с проверенной контрольной точки, сохраняя выполненную работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить квитанции удалённого запуска без отправки, сохраняя сходимость цели или неизвестный исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт стабильного идентификатора запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным пошаговым выводом и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключают вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Проверить репетицию физического восстановления PostgreSQL и её зафиксированные свидетельства |

См. [Автоматизация Xec](./automation.md) для сведений об ограничениях выполнения, проверке ревизий, отмене и восстановлении после сбоев. Шаг `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [закреплённые релизные шаги](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Метод `refreshTopologyMetadata({ project, stack? })` доступен только администратору: он собирает декларации начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Он возвращает `refreshed` и список `failures` по каждому приложению, сохраняя предыдущие метаданные при сбое. Операции уровня `viewer` (`getTopology` и `getTopologyWorkspace`) сообщают источник деклараций, время сбора и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие деклараций](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явная операция уровня `viewer`. Она сравнивает сохранённые хеши архивов и размеры в байтах с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её узловой аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаря владельца и допускает как пользователей с правами чтения, так и аутентифицированные сервисные идентификаторы кластера. Обе операции доступны только для чтения, ограничены по ресурсам и не вызываются при опросе состояния. См. [подтверждение релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операция уровня `viewer`. Она возвращает проверки предварительных условий с метками времени, планируемые изменения и явный список непроверенного покрытия без выделения ресурсов и импорта модулей начальной загрузки приложений. Импортированные имена конфигураций разрешаются в ту же область среды выполнения, что и при запуске (`Start`); отчёт сохраняет публичные имена проекта и стека. Параллельные читатели используют результаты одной выполняемой проверки. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, управление владением инфраструктурой и квитанции жизненного цикла для каждого узла.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения проекта и топология | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевая рабочая область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача управления на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релизов | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Методы `reviewReleaseMigrations` и `migrateRelease` (только для администратора) проверяют и выполняют подготовленные локальные миграции релизов на сохранённых привязках PostgreSQL с журналами для каждой программы (отклоняемыми в `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (только для администратора) привязывает одноразовые счётчики попыток контроллера для возобновляемой отправки релиза, `checkRelease`/`deployReviewedRelease` принимают параметр `applicationChange` (`{ add }` или `{ returnOf }`) при `infrastructure: 'preserve'`, а `stackMaintenance` дополнительно поддерживает прошедшие ревью действия обслуживания пользовательских пар `'review' | 'hold' | 'verify' | 'release'` с параметром `userHold` (возвращая `UserMaintenanceReceipt` и `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступен только администратору. Без параметра `review` он формирует предварительный просмотр перезагрузки шлюза из локального рабочего дерева для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированной рабочей копии и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки с флагом `--keep-infrastructure` на отключённом локальном стеке) проверяет холодный шлюз рабочей копии без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного дайджеста SHA-256 в `review` применяет именно этот переход и регистрирует в аудите событие `project.infrastructure.reload-gateway` (включая `retainedStop`, если оно присутствует) без сохранения локальных путей, содержимого файлов или наблюдений воркера.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только администратору) координируют проверенное восстановление после отклонённой прямой загрузки шлюза. `reviewGatewayPreparation` проверяет оба дерева установленных приложений, прямой селектор, обслуживающее поколение и свидетельства отказа под арендой хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет одну повторную попытку только для статических файлов без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочей области. Базовое имя каталога не является запросом на переименование. Остановите работающие или запускающиеся стеки перед перемещением проекта в другой каталог релиза. При следующем запуске конфигурация будет загружена заново по новому пути. При отклонении пути регистрация остаётся без изменений. Используйте для обновлений неизменяемый каталог релиза; в противном случае изменяемая символическая ссылка `current` может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; операции CRUD для проектов (`addProject`, `updateProject`, `removeProject`) и стеков (`createStack`, `deleteStack`) — `admin`. Изменения целевой конфигурации (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют роль `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий логический режим. Если параметр опущен или равен `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет контейнеры и владение ими. Строки, числа и `null` недопустимы. Режим является частью дайджеста проверки, плана узла и подписанного разрешения кластера; его переключение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` сохраняет выбранный режим при перезагрузке страницы и бэкенда. Сохранение инфраструктуры удерживает выбор релиза, но отключает автоматический запуск приложений — так же, как и полная остановка. Оно не добавляет путь выполнения только для администратора и не даёт пользователю с ролью `viewer` прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD зашифрованных секретов.

| Метод | Эффект |
| ----- | ------ |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет без возврата его открытого текста |
| `copy({from, to})` | Скопировать секрет между ключами хранилища без раскрытия его открытого текста |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Синхронизация состояния между демонами (взаимодействие «сервис-сервис», используемое в режиме кластера).

| Метод | Эффект |
| ----- | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Получить ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь помеченный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера для исходного тикета. Оба метода учебной тревоги требуют роль `service_role`. |
| `ackDrained({ids, receipt?})` | Подтвердить данные, надёжно принятые вызывающей стороной |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; только администратор или сервисный идентификатор |
| `acknowledgeReconciliation({proofs})` | Зачесть сохранённые свидетельства по привязанным к полезной нагрузке доказательствам базы данных (только сервисный идентификатор) |

`drainBuffer` и `readUnverifiedMetrics` принимают запросы от администраторов и аутентифицированных машин. Только `service_role` может подтвердить выгруженный пакет или зачесть исторические свидетельства. Администраторы просматривают и исправляют записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется просмотр. Для исправления передайте `restore: true`. Контроллер привязывает каждый пакет к своему аутентифицированному подключению узла. Все роли чтения в Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Репликация в продакшене использует аутентифицированное mesh-подключение мастера для выгрузки пакетов `drainBuffer` с каждого ведомого узла (`slave`). Мастер принимает пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи записываются в журнал как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узла и журналы mesh-сети. Недоступное значение означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентарь хоста.

| Метод | Эффект |
| ----- | ------ |
| `getSnapshot({ fresh?, section? }?)` | ЦП, память, точки монтирования, внешние интерфейсы, контейнеры хоста и запущенный демон. При устаревании кэшированного снимка свежее чтение ожидает завершения одного общего сбора; передайте `{ fresh: true, section: 'disks' }` для получения лёгкого `DiskSnapshot`. |

Веб-приложение использует этот метод для карточки сведений о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Действие |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляции для авторизованных читателей и машинных пиров на мастере |
| `previewReset({ scope })` | `admin` | Предварительный просмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выдача одноразового UUID проверки, действительного в течение 2 минут |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения, очистка выбранных таблиц и фиксация квитанции аудита `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного результата `TelemetryResetResult` (или `null`) после потери ответа с подтверждением |

Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации логов и метрик; контроллер подтверждает зафиксированные данные (см. [подтверждение репликации](./cluster.md)).

Операции сброса требуют наличия контроллера PostgreSQL с включённым хранилищем аудита (воркеры/подчинённые узлы и демоны, работающие только с SQLite, отклоняют их). Каждая проверка привязывается к `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающего, а также к идентификатору базы данных и таблицы (`oid` и `pg_relation_filenode`), истекает через 120 секунд и расходуется до начала выполнения операции в базе данных.

Общие DTO и runtime-защитники типов экспортируются из `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`. См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и [Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии в кластере. Зарегистрированный контроллер дополнительно сообщает о своей аренде в PostgreSQL.

| Метод | Действие |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, актуальность аренды, наблюдаемый лидер и число пиров |
| `stepDown()` | Локальное сложение полномочий и освобождение эпохи этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Все операции чтения требуют роль `viewer`/`operator`/`admin` или служебную учётную запись плоскости управления. Сложение полномочий требует прав администратора. Прежние анонимные методы голосования и heartbeat были удалены. Наблюдение за арендой не служит защитой (fence) для удалённых побочных эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запрос распределённых трассировок.

| Метод | Действие |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспектирование только для чтения |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, остановка, секреты, смена ролей |
| анонимная   | любой с доступом к сокету          | `ping` и публичные конечные точки входа и сессии |

Методы одного и того же сервиса могут требовать разные роли:
- `OmnitronAuth.signIn` является анонимным; `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего (`@Public({ auth: true })`), работая с собственной учётной записью вызывающего — не ограничено ролью `admin`.
- `OmnitronProject.listProjects` требует роль `viewer`; `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack` — `admin`.

## Вызов сервиса из вашего кода {#querying-a-service-from-your-code}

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

Тот же код работает с удалённым демоном при замене URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` также экспортирует общие вспомогательные средства плоскости управления, включая `isLostRpcAcknowledgement` (отличающий неоднозначную потерю транспорта от подтверждённого отклонения RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` и `projectStarterOptions`.

### Объявления начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки должен принимать запросы на порту с заданным смещением, откладывая фоновые задачи с побочными эффектами до явной верификации, экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция отфильтровывает исключительно фоновые модули без прослушиваемых портов или открытой топологии, применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и обычные владельцы процессов не могли случайно запустить отложенных воркеров.

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих состояние методов по публичной плоскости TCP без RBAC.** Методы уровня оператора изменяют состояние приложений — открывайте их только за надлежащей аутентификацией.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из резервной копии) могут выполняться минуты — предпочитайте шаблон «запустил и забыл» (запустить операцию; опрашивать статус) вместо долго удерживаемого RPC-вызова.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своей исходящей очереди (outbox). Отслеживайте доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренняя инфраструктура взаимодействия между демонами. Его структура может меняться между релизами без предупреждения.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и `deployments`. Операторы могут использовать `previewTests`, чтобы проверить выборку тестов для запрошенной ревизии проекта до запуска сборки. `prune` (только для администратора) принимает необязательную область `project`, защищает активные выборы стека (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а также свидетельства воркеров или потребителей) наряду с историей аудита, отклоняет устаревший параметр `apply: true` и перед удалением артефактов требует 64-символьный шестнадцатеричный дайджест `review`, возвращённый его предварительным просмотром. В приватном хранилище релизов контроллера по умолчанию (когда `OMNITRON_RELEASES_DIR` не задан и нет активных или ожидающих в очереди сборок) подтверждённые развёртывания приложений также автоматически выводят из эксплуатации неиспользуемые устаревшие архивы приложений, сохраняя при этом цели отката, пути шлюза `statics/`, идентификатор манифеста и логи подготовки (фиксируя записи аудита `release.retention.archived` или `release.retention.deferred`). Выполнение сборок и состояние артефактов отделены от истории развёртываний. Рабочий процесс см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам. Проверяйте доступность, прежде чем интерпретировать пустой результат как доказательство того, что операция не выполнялась. Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления и к каким результатам они привели.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробнее о транзакциях, аудите и отзыве доступа см. в разделе [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении, проверке хоста и ограниченном бинарном вводе-выводе см. в разделе [Рабочее пространство SSH](./terminal.md). Оба сервиса зарегистрированы на мастере; они не являются API управления пользователями приложений.

## Дополнительные методы сервисов демона {#additional-daemon-service-methods}

| Сервис | Публичные методы |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Сервисы файлового рабочего пространства {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | `admin` + активная сессия человека / доверенная локальная CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная служебная учётная запись mesh-сети |

`OmnitronFiles` — это администраторский API, доступный только на мастере: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; для операций изменения и чтения содержимого требуется подтверждение намерения для аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол v1 только для аутентифицированных служебных пиров плоскости управления. Он реализует доступ на уровне ОС, приватную подготовку файлов и устойчивые квитанции записи. Он не является RPC-прокси для браузера или приложений. См. [Файловое рабочее пространство](./files.md).


Операции остановки получателя, возобновления, маршрутизации и передачи управления в `OmnitronProject` принимают только аутентифицированные машинные учётные данные. `stopStack` и `resumeInstalledStack` координируют их от имени оператора. Узлы проверяют владение и допуск перед применением эффекта. Их устойчивые квитанции доступны контроллеру после разрыва транспорта.

`OmnitronProject` также координирует проверяемые аддитивные миграции PostgreSQL через шесть методов (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию писателя и устойчивое сохранение результата независимому локальному сервису получателя на Unix-сокете `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с `OmnitronAlerts.markNotificationsRead` для синхронизации квитанций прочтения приватных входящих уведомлений по Netron (`daemon.inbox_changed`). Операции изменения контейнеров в `OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы устаревшее действие не могло сработать на пересозданном контейнере. См. [Проверяемые аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель аутентификации
- [Архитектура](./architecture.md) — где располагаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из этих методов
- [Console](./console.md) — веб-приложение использует те же сервисы
