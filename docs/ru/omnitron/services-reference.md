---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы и роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Справочник сервисов {#services-reference}

Идентификатор сервиса и количество публичных методов можно найти в [проиндексированных исходниках](../reference/api-index.mdx) ниже. Роли, транспортные ограничения и включённые модули определяют, какие вызовы может выполнять клиент. Локальный администратор и зарегистрированный узел используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Перепроверьте эту страницу из корня репозитория веб-сайта, заменив путь из примера
на путь к вашей отдельно полученной копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки состояния Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям (типичное) |
| ---- | ------------------------------ | ------ | ------------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение плоскости управления (статус); локальный Unix-администратор (управляющий адрес и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие права) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отметки о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Чтение для viewer, инвентаризация и блокировки размещения для operator (`drainNode`/`resumeNode`), автономное освобождение для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы выполняют предпросмотр графов и отправляют предложения для комнат. Администраторы управляют активациями, доставками и отметками о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет подтверждение получения от принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентичность сервиса и допуск передачи для проверки пира и подтверждения получения. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Инвентаризация и наблюдения за хранилищем для viewer, управление контейнерами для operator, допуск хранилища плоскости управления и проверки отклонения, ограниченные действия на хосте и шлюзе |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Инвентаризация для viewer, операции с бандлами для operator, восстановление, учения, системные переходы, повторная валидация подготовки и обновление пар пользовательских менеджеров Linux для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет свою зарегистрированную идентичность, подпись или подтверждение, специфичное для церемонии. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Чтение и проверки остановки для viewer; жизненный цикл, проверки запуска и проверки релизов для operator; администратор управляет регистрациями, проверками хоста/миграции/размещения, локальными перезагрузками шлюза, подготовленными миграциями релизов, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентаризация для viewer, предпросмотр тестов, журналы, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате, инструменты в рамках хода и локально подключённые адаптеры для operator. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------------------ | ------ | -------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | аутентифицированное чтение и сложение полномочий администратором (step-down) |

А также основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | --------------------- | ------ | -------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанное — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет фасад метрик, защищённый ролями, и импортирует сервис проверки состояния Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | --------------------- | ------ | -------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | чтение для viewer / плоскости управления (включая `getStorageStatus`); `flush` для operator / плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение к плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Он сообщает о наблюдаемой доступности как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат PascalCase вида `Omnitron<Subsystem>`
без суффикса версии. `Health@1.0.0` является исключением и не будет
переименовываться: этот идентификатор представляет собой собственную версионированную форму Netron, объявленную
пакетом `@omnitron-dev/titan-health` для каждого приложения, которое импортирует этот
модуль, поэтому Omnitron не вправе его менять. Выполняйте запросы к нему, указывая
суффикс целиком.

## Что выводит `availableServices` {#what-availableservices-lists}

При сбое `query_interface` демон записывает в журнал имеющиеся у него идентификаторы.
Этот список является **надмножеством** данной страницы: управляемые приложения регистрируют
свои собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не доказывает, что это сервис демона, а его отсутствие
на этой странице не свидетельствует о пробеле в документации.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Именно так под капотом работают CLI и веб-приложение. Типизированные клиентские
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

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные типы параметров и возвращаемых значений приведены в файлах `src/services/<name>.rpc-service.ts` и импортируемых ими типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для пороговых значений, заданных оператором (превышение значения метрики, N аварийных завершений приложения и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный параметр `expectedRevision` защищает от одновременного редактирования) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId})` | Отметить как подтверждённое (подтверждающий пользователь определяется из аутентифицированной сессии) |
| `getActiveAlerts({limit?, inboxFor?})` | Активные в данный момент, неразрешённые оповещения (передайте `inboxFor`, чтобы спроецировать состояние прочтения для конкретного пользователя) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении уведомлений во входящих для конкретного пользователя (`viewer`+) |
| `getSummary()` | Сводные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Список собственных активных сессий вызывающей стороны |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` все имеют атрибут `allowAnonymous` (учётными данными выступает
идентификатор сессии или токен). Методы `getActiveSessions` и `changePassword`
помечены как `@Public({ auth: true })` — они доступны любой аутентифицированной
вызывающей стороне для работы со своей собственной учётной записью (без
ограничения правами администратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление и планирование по расписанию.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Сохранить `storage-objects` (с явным указанием бакета) или `tor-keys` одного стека |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полное резервное копирование, включая состояние вне баз данных |
| `listBackups({database?})` | Список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи данных для БД, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Незавершённые квитанции операций резервного копирования и восстановления, включая проверенные неизвестные копии |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если её нет |
| `cancelOperation({id, revision})` | Запросить отмену конкретной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; эффект никогда не воспроизводится повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить создание новой резервной копии с сохранением неизвестного исхода и ограничения на восстановление; доступно начиная с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роли
`viewer`; любая операция изменения требует роли `admin`.

Идентификатор операции обозначает одну попытку; его повторное использование
не запускает резервное копирование или восстановление заново. Перед отменой или
сверкой прочитайте актуальную квитанцию: при изменении ревизии запрос будет
отклонён. Отмена может вернуть статус `cancelling` или `unknown`, пока завершение
не подтверждено, и не отменяет записи в базу данных, уже применённые в ходе
восстановления. Сверка проверяет зафиксированный ресурс выполнения; она не
может вывести факт успеха из отсутствия процесса или повторно воспроизвести
неподтверждённую операцию. Проверка администратором фиксирует
аутентифицированного участника и точную ревизию; она не сертифицирует архив и
не останавливает исполнитель. См. [проверку неизвестных резервных копий](./cli.md#backup-unknown-review)
для сведений об онлайн-/офлайн-допуске и требовании совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ совместимости к устаревшим записям операций на уровне отдельных приложений.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релизов/стеков |
| `rollback({app, deployedBy?})` | Отклоняет запрос до каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов на уровне отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство фактически выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron через Docker и SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Просканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается на неё
для получения обновлений интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Отменить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны для роли `viewer`. Публикация осуществляется внутри демона.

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

Межузловые операции с парком узлов: регистрация узлов, вывод из обслуживания (drain), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Проверить один узел |
| `getSummary()` | Сводное состояние / счётчики |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Установить блокировку размещения конечных точек (`{ success, drainRevision }`); запущенные процессы продолжают работать |
| `resumeNode({nodeId, drainRevision})` | Снять блокировку размещения, если у узла есть свежий heartbeat (`<= 30s`) и совпадающий `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Снять блокировку размещения на офлайн-узле и отметить его как офлайн (`admin`) |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роли `viewer`;
обновления инвентаря и блокировки размещения (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
— роли `operator`; для `releaseOfflineNode` требуется роль `admin`. Планировщик фиксирует локальную активность относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняет проверки HTTP / TCP / БД по запросу.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и принадлежащий хосту ingress.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, окружение, сети) |
| `listContainers({owner?}?)` | Все управляемые контейнеры (необязательный фильтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Разрешённые хост / порт / учётные данные для логического сервиса |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Вывести последние строки журналов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить инфраструктуру существующего стека для сохранения без согласования |
| `provisionStack` / `inspectHostServices` | Согласовать или проверить инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опросить выбранные юниты хоста без чтения командных строк, журналов или учётных данных |
| `selectGatewayModule` | Проверить и выбрать проверенный модуль Lua на сохранённом шлюзе в рамках остановки получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное/наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверками поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |
| `observeStorage` / `storageActivity` | Прочитать локальные резервы хранилища, ограничения монтирования (`readyDecline?`) и активные/приостановленные пакетные резервирования хранилища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Проверять, защищать от несогласованных отказов, резервировать, отправлять и закрывать ограниченные пакетные тикеты хранилища контроллера (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` принимает необязательные идентификаторы снимков `declineId` и `headroom` (`StorageStatusRequest`) и возвращает `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` и `declineAfterMs`; `guardStorageDecline` предотвращает принятие повторной записи устаревшим контроллером после несогласованного отказа; поддерживает `observedSettlement: true`, привязку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свежее подтверждение после записи `settleStorage({ ticket, outcome, snapshot?, recovery? })` и невостребованный отзыв через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Пользователи с ролью `viewer` могут читать инвентарь и журналы. Запуск, остановка и удаление контейнеров
требуют прав оператора или администратора. Получение сведений о подключении, развёртывание, инспектирование
хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным машинам.
Настройка ingress, откат перехвата и восстановление требуют роли `admin` или
`service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Последние строки журналов |
| `listDeployments({namespace?})` | Список развёртываний |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Последовательный перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется командами `omnitron k8s ...`. Для каждого метода требуется роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковое чтение журналов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация журналов |
| `getLogStats()` | Размер журналов по приложениям и статистика ротации |
| `getIngestionStats()` | Общее число принятых / отброшенных записей и заполненность буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Последние `tail` записей от старых к новым (по умолчанию 100) |
| `readLocalLaunchLogs({handles, ...})` | Постраничное чтение локальных для получателя строк базы данных `logs` (`nodeId IS NULL`) для подтверждённых дескрипторов и окна запуска (`service_role`) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что полнотекстовый фильтр называется `search`, а не `grep`, а `streamLogs` работает в режиме опроса — метод возвращает страницу, заканчивающуюся текущим моментом, и не удерживает открытую подписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, просмотра истории её состояния или управления её программным обеспечением. Порядок операций см. в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-сеть и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Восстановление исторических данных (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивной стадии | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Обновления пар user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемое раскатывание бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (открывает `preflightSelectionRevision` на `KernelRolloutTarget`) |

Включает механизмы шкалы времени безотказной работы, которые веб-приложение использует для отрисовки зелёно-жёлто-красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация на базе Xec и командной оболочки, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Для всех методов требуется роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Мутации должны фиксировать намерение в журнале аудита до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определить пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его ID и историю запусков |
| `getPipeline({id, workspace?})` | Прочитать один пайплайн, его ревизию и возможность условного обновления |
| `listPipelines(query?)` | Список зарегистрированных определений (необязательный запрос пагинации/фильтрации) |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при приёме. |
| `deletePipeline({id})` | Удалить пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Захватить проверенный запрос один раз или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить выполнение с проверенной контрольной точки, сохранив выполненную работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить удалённые квитанции запуска без отправки команд, сохраняя сходимость целей или неопределённый исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт со стабильным ID запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться принадлежащего запуска, возвращая `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Один запуск с ограниченным выводом по шагам, `remoteOutcome?: 'completed' \| 'unconfirmed'` и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; без вывода шагов и параметров |
| `inspectPhysicalRestore({project, stack, ...})` | Проверить репетицию физического восстановления PostgreSQL и её зафиксированные подтверждения |

Ограничения выполнения, проверку ревизий, отмену и восстановление после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг с `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Подтверждённый резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые данные об установке и владельце отдельно от сохранённого определения. Подробнее см. в разделе [закреплённые шаги релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администраторам (`admin`): он собирает декларации начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Метод возвращает `refreshed` и ошибки по приложениям (`failures`), сохраняя предыдущие метаданные при сбое. Операции чтения для роли `viewer` (`getTopology` и `getTopologyWorkspace`) сообщают источник деклараций, время сбора и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие декларациями](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — это явная операция для роли `viewer`. Она сравнивает хэши и количество байтов сохранённых архивов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанции запуска. Её узел-аналог `OmnitronDaemon.inspectInstalledArtifacts({ names })` принимает канонические ключи инвентаря владельца и допускает как читателей-людей, так и аутентифицированные сервисные идентификаторы кластера. Обе операции выполняются только для чтения, ограничены по ресурсам и отсутствуют в опросе статуса. См. [свидетельства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — это операция для роли `viewer`. Она возвращает снабжённые временными метками проверки предварительных условий, планируемые изменения и явное неподтверждённое покрытие без развёртывания инфраструктуры или импорта кода начальной загрузки приложений. Импортированные имена конфигураций разрешаются в ту же область среды выполнения, что и Start; отчёт сохраняет публичные имена проекта и стека. Одновременно выполняющиеся читатели разделяют текущую выполняемую проверку. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и квитанции жизненного цикла для каждого узла.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения проекта и топология | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевое рабочее пространство | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на узле-получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача управления на узле-получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` и `migrateRelease` (только `admin`) проверяют и запускают подготовленные локальные миграции релиза для сохранённых привязок PostgreSQL с по-программными журналами (отклоняются методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (только `admin`) привязывает одноразовые счётчики попыток контроллера для возобновляемой отправки релиза, `checkRelease`/`deployReviewedRelease` принимают `applicationChange` (`{ add }` или `{ returnOf }`) при `infrastructure: 'preserve'`, а `stackMaintenance` дополнительно поддерживает проверенные действия обслуживания пользовательских пар `'review' | 'hold' | 'verify' | 'release'` с `userHold` (возвращая `UserMaintenanceReceipt` и `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступен только администраторам (`admin`). Без `review` он предварительно проверяет локальную перезагрузку шлюза рабочего дерева для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированного рабочего дерева и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки с `--keep-infrastructure` на отключённом локальном стеке) проверяет холодный шлюз рабочего дерева без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного дайджеста SHA-256 `review` применяет именно этот переход и записывает в аудит `project.infrastructure.reload-gateway` (включая `retainedStop`, если он указан), не фиксируя локальные пути, содержимое файлов или наблюдения воркеров.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба только для `admin`) координируют проверенное восстановление после отклонённой прямой загрузки шлюза. `reviewGatewayPreparation` проверяет оба установленных дерева приложений, прямой селектор, обслуживаемое поколение и свидетельства отказа под арендой хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет единственную повторную попытку только со статикой без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочего пространства. Базовое имя каталога не является запросом на переименование. Остановите работающие или запускающиеся стеки перед перемещением проекта в другой каталог релиза. Конфигурация перезагружается из нового пути при следующем запуске. Отклонённый путь оставляет регистрацию без изменений. Для обновлений используйте неизменяемый каталог релиза; изменяемая символическая ссылка `current` в противном случае может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; операции CRUD для проектов (`addProject`, `updateProject`, `removeProject`) и CRUD для стеков (`createStack`, `deleteStack`) — `admin`. Изменения целевого состояния (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочего пространства](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий булев режим. Если параметр опущен или равен `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет их и их владение. Строки, числа и `null` недопустимы. Режим является частью дайджеста проверки, плана узла и подписанного разрешения кластера; его переключение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим через перезагрузки страницы и бэкенда. Сохранение инфраструктуры сохраняет выбор релиза, но отключает автоматический запуск приложений — точно так же, как полная остановка. Оно не добавляет путь выполнения только для администратора и не предоставляет роли `viewer` права на изменение.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Операции CRUD для зашифрованных секретов.

| Метод | Действие |
| ----- | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет без возврата его открытого текста |
| `copy({from, to})` | Скопировать секрет между ключами хранилища без раскрытия его открытого текста |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (взаимодействие между сервисами, используется в кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Извлечь ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь помеченный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера для исходного тикета. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids, receipt?})` | Подтвердить данные, которые вызывающая сторона надёжно приняла |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; требуется `admin` или сервисный идентификатор |
| `acknowledgeReconciliation({proofs})` | Зафиксировать сохранённые свидетельства по привязанным к полезной нагрузке доказательствам базы данных (только сервисный идентификатор) |

`drainBuffer` и `readUnverifiedMetrics` принимают запросы от администраторов и аутентифицированных машин. Подтвердить извлечённый пакет или зафиксировать исторические свидетельства может только `service_role`. Администраторы проверяют и восстанавливают записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Передайте `restore: true` для восстановления. Контроллер привязывает каждый пакет к своему аутентифицированному подключению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Репликация в рабочей среде использует аутентифицированное mesh-подключение мастера для извлечения пакетов `drainBuffer` с каждого подчинённого узла. Мастер принимает пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до тех пор, пока не будут подтверждены. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи регистрируются в журнале как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узла и журналы mesh-сети. Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентаризация хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh?, section? }?)` | ЦП хоста, память, точки монтирования, внешние интерфейсы, контейнеры и работающий демон. Чтение свежих данных ожидает одного общего сбора, когда кэшированный снимок устарел; передайте `{ fresh: true, section: 'disks' }` для облегчённого `DiskSnapshot`. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Эффект |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляции для авторизованных читателей и машинных пиров на мастере |
| `previewReset({ scope })` | `admin` | Предварительный просмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выдача одноразового UUID проверки, действительного в течение 2 минут |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения, очистка выбранной таблицы или таблиц и фиксация квитанции аудита `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного `TelemetryResetResult` (или `null`) после потери ответа с подтверждением |

Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик; контроллер подтверждает зафиксированные данные (см. [свидетельства репликации](./cluster.md)).

Операции сброса требуют контроллера на PostgreSQL с включённым хранилищем аудита (воркеры/слейвы и демоны только на SQLite отклоняют их). Каждая проверка привязана к `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающего, а также к идентификатору базы данных/таблицы (`oid` и `pg_relation_filenode`), истекает через 120 секунд и потребляется до начала выполнения запроса в базе данных.

Общие DTO и проверки типов времени выполнения экспортируются из `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`. См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и [Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии. Зарегистрированный контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Эффект |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, свежесть аренды, наблюдаемый лидер и число пиров |
| `stepDown()` | Понизить локальный статус и освободить эпоху этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую свежую аренду |

Все операции чтения требуют роль `viewer`/`operator`/`admin` либо служебную идентичность плоскости управления. Понижение статуса (`stepDown`) требует прав администратора. Прежние анонимные методы голосования и heartbeat были удалены. Наблюдение аренды не является барьером (fence) для удалённых эффектов; см. [координация кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запросы распределённых трассировок.

| Метод | Эффект |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Сводка ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспекция только для чтения |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| anonymous   | любой, у кого есть доступ к сокету | `ping` и публичные конечные точки входа и сессий |

Методы одного и того же сервиса могут различаться по требуемым ролям:
- `OmnitronAuth.signIn` является анонимным; `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего (`@Public({ auth: true })`), работая с собственной идентичностью вызывающего — доступ не ограничен администратором.
- `OmnitronProject.listProjects` требует `viewer`; `OmnitronProject.startStack` требует `operator`; `OmnitronProject.deleteStack` требует `admin`.

## Запрос к сервису из вашего кода {#querying-a-service-from-your-code}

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

Этот же код работает с удалённым демоном при замене URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` также экспортирует общие вспомогательные функции плоскости управления, включая `isLostRpcAcknowledgement` (отличающую неоднозначную потерю на уровне транспорта от подтверждённого отклонения RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` и `projectStarterOptions`.

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки (bootstrap) должен принимать запросы со смещением порта и откладывать фоновые задачи с побочными эффектами до явной проверки, экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция отфильтровывает исключительно фоновые модули без портов прослушивания или открытой топологии, применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и обычные владельцы процессов не могли случайно запустить отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов мутирующих методов через публичную плоскость TCP без RBAC.** Методы уровня оператора изменяют состояние приложений — открывайте их только за надлежащей аутентификацией.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из резервной копии) могут выполняться минутами — предпочитайте шаблон «запустил и забыл» (запустите выполнение; опрашивайте статус) вместо долго удерживаемого RPC-вызова.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своём буфере исходящих сообщений (outbox). Отслеживайте доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренняя инфраструктура взаимодействия между демонами. Его форма может меняться между релизами без уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и `deployments`. Операторы могут использовать `previewTests` для просмотра выборки тестов для запрошенной ревизии проекта перед запуском сборки; и `projectCommit`, и `testBase` принимают полные 40-символьные SHA-1 или 64-символьные SHA-256 Git OID в нижнем регистре и должны использовать один и тот же формат объектов. `prune` (только для администратора) принимает необязательную область `project`, защищает активные выборы стеков (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а также свидетельства воркеров или потребителей) наряду с историей аудита, отклоняет устаревший параметр `apply: true` и требует 64-символьный шестнадцатеричный дайджест `review`, возвращённый предварительным просмотром, перед удалением артефактов. В приватном хранилище релизов контроллера по умолчанию (когда `OMNITRON_RELEASES_DIR` не задана и нет активных или стоящих в очереди сборок) подтверждённые развёртывания приложений также автоматически выводят из обращения неиспользуемые устаревшие архивы приложений, сохраняя при этом цели отката, пути шлюза `statics/`, идентичность манифеста и журналы подготовки (с записью событий аудита `release.retention.archived` или `release.retention.deferred`). Выполнение сборок и состояние артефактов отделены от истории развёртываний. Подробнее о рабочем процессе см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет `available` и `list` — оба метода доступны только администраторам. Проверяйте доступность перед тем, как трактовать пустой результат как доказательство отсутствия операций. Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления и к каким результатам они привели.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. См. [Доступ к Console](./access.md) о транзакциях, аудите и отзыве сессий.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. См. [Рабочее пространство SSH](./terminal.md) о владении, проверке хостов и ограниченном бинарном вводе-выводе. Оба сервиса зарегистрированы на мастере; они не являются API управления пользователями приложений.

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

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + живая человеческая сессия / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — администраторский API, доступный только на мастере: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; мутации и чтение содержимого требуют намерения аудита (audit intent).

`OmnitronFileNode` работает на каждом узле и предоставляет `invoke` (типизированный файловый протокол v1 для доступа к ОС, приватного стейджинга и устойчивых квитанций записи) и `confirmArchiveRetirement` (уведомление получателя только на слейве, подтверждающее вывод из обращения переданных архивов после подтверждённого продвижения релиза) исключительно для аутентифицированных сервисных пиров плоскости управления (`service_role`). Он не является RPC-прокси для браузера или приложений. См. [Файловое рабочее пространство](./files.md).

Операции остановки, возобновления, маршрутизации и передачи управления на получателе в `OmnitronProject` принимают только аутентифицированные машинные учётные данные. `stopStack` и `resumeInstalledStack` координируют их от имени оператора. Узлы проверяют владение и допуск перед применением эффекта. Их устойчивые квитанции доступны контроллеру после разрыва транспорта.

`OmnitronProject` также координирует проверенные аддитивные миграции PostgreSQL через шесть методов (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию писателя (writer fencing) и устойчивое сохранение результатов независимому локальному сервису получателя `OmnitronPreservedDataOwner` на Unix-сокете (`serveMigrationDataOwner` из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с `OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении приватных входящих уведомлений через Netron (`daemon.inbox_changed`). Мутации контейнеров в `OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы устаревшее действие не могло сработать на пересозданном контейнере. См. [Проверенные аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Смотрите также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель авторизации
- [Архитектура](./architecture.md) — где живут эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному методу здесь
- [Console](./console.md) — веб-приложение использует те же сервисы
