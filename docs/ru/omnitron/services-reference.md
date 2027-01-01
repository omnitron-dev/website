---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы и роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификаторы сервисов и количество публичных методов для [проиндексированного исходного кода](../reference/api-index.mdx). Набор вызовов, доступных клиенту, определяется ролями, ограничениями транспорта и включёнными модулями. Локальный администратор и зарегистрированный пир используют разные сервисы для проверки передачи потока. [Аутентификация в демоне](./daemon.md#auth-flow)

Вы можете перепроверить эту страницу из корня репозитория веб-сайта, заменив
пример пути на вашу отдельно полученную копию исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки работоспособности Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ролевой доступ (типичный) |
| ---- | ------------------------------ | ------ | ------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение плоскости управления (статус); локальный Unix-администратор (управляющий адрес и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (фактические разрешения) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная сессия пользователя / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отметки о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 аутентифицированных) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | чтение для viewer; инвентарь и блокировки размещения (`drainNode`/`resumeNode`) для operator; офлайн-освобождение для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают графы и отправляют предложения комнат. Администраторы управляют активациями, доставками и уведомлениями о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная сервисная идентичность и допуск передачи для пиринговой проверки и получения квитанции. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | инвентарь и наблюдения за хранилищем для viewer, управление контейнерами для operator, допуск хранилища плоскости управления, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов логов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | инвентарь для viewer, операции с бандлами для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированную идентичность, подпись или специфическое для церемонии доказательство. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная сессия пользователя / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | чтение и проверки остановки для viewer; жизненный цикл, проверки запуска и проверки релизов для operator; администратор управляет регистрациями, проверками хостов/миграций/размещения, локальными перезагрузками шлюза, подготовленными миграциями релизов, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | инвентарь для viewer, предпросмотр тестов, логи, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор инстанса через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты в пределах хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | чтение плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ролевой доступ |
| ---- | ------------------------------ | ------ | -------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | аутентифицированное чтение и понижение роли администратора (step-down) |

А также базовый супервизор:

| Файл | Идентификатор сервиса | Методы | Ролевой доступ |
| ---- | --------------------- | ------ | -------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанный — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет защищённый ролями фасад метрик и импортирует сервис проверки работоспособности Titan:

| Файл | Идентификатор сервиса | Методы | Ролевой доступ |
| ---- | --------------------- | ------ | -------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | чтение для viewer/плоскости управления (включая `getStorageStatus`); `flush` для operator/плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Обнаруженная доступность отображается в отчёте как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат PascalCase вида `Omnitron<Subsystem>` без
суффикса версии. Исключением является `Health@1.0.0`, и он не будет
переименован: этот идентификатор представляет собой собственную версионированную форму Netron, объявленную в
`@omnitron-dev/titan-health` для каждого приложения, импортирующего этот
модуль, поэтому Omnitron не вправе его изменять. Запрашивайте его с указанием суффикса.

## Что содержит список `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в лог имеющиеся у него идентификаторы.
Этот список является **надмножеством** этой страницы: управляемые приложения регистрируют
свои собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не доказывает, что это сервис демона, а его отсутствие
на этой странице не свидетельствует о пропуске в документации.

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
`OmnitronPreservedDataOwner`) не предоставляются на публичной шине демона.

## Обзор по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts` и в импортируемых оттуда типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для пороговых значений, заданных оператором (метрика превышает значение, приложение завершилось аварийно N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный параметр `expectedRevision` защищает от одновременных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId})` | Отметить как подтверждённое (подтвердивший пользователь определяется из аутентифицированной сессии) |
| `getActiveAlerts({limit?, inboxFor?})` | Активные, неразрешённые оповещения (передайте `inboxFor`, чтобы спроецировать состояние прочтения для конкретного пользователя) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении уведомлений для конкретного пользователя (`viewer`+) |
| `getSummary()` | Сводные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT и идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Получить список собственных активных сессий вызывающего |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` имеют атрибут `allowAnonymous` (учётными данными выступает идентификатор сессии или токен). `getActiveSessions` и `changePassword` помечены `@Public({ auth: true })` — их может вызывать любой аутентифицированный клиент для работы с собственной учётной записью (без требования прав администратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, управление расписанием.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Снять резервную копию `storage-objects` (с явным указанием бакета) или `tor-keys` для одного стека |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полное резервное копирование, включая состояние вне баз данных |
| `listBackups({database?})` | Получить список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить периодическое резервное копирование |
| `getSchedule({database})` | Получить текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, результаты выполнения по расписанию, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие квитанции операций резервного копирования и восстановления, включая проверенные резервные копии с неизвестным статусом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену конкретной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения на стороне бэкенда; никогда не повторяет действие |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить создание новой резервной копии, сохранив неизвестный исход и ограничение на восстановление; доступно начиная с 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) доступны роли `viewer`; любая мутация требует прав `admin`.

Идентификатор операции обозначает одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Перед отменой или сверкой прочитайте актуальную квитанцию: изменённая ревизия будет отклонена. Отмена может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не откатывает записи в базу данных, уже применённые при восстановлении. Сверка наблюдает за зафиксированным ресурсом выполнения; она не может вывести успешность из отсутствия процесса и не повторяет неподтверждённую операцию. Административная проверка фиксирует аутентифицированного субъекта и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. Подробнее об онлайн- и офлайн-допуске и требовании совместимой среды выполнения см. в разделе [проверка резервных копий с неизвестным статусом](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ совместимости к устаревшим записям операций по отдельным приложениям.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет вызов: используйте рабочий процесс развёртывания релиза/стека |
| `rollback({app, deployedBy?})` | Отклоняет вызов до выполнения каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются свидетельством наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство фактически выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей, управляемых Omnitron, через Docker и SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Просканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается на неё для
получения обновлений интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удалить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны роли viewer. Публикация выполняется исключительно внутри демона.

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

Межузловые операции парка серверов: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Проверить один узел |
| `getSummary()` | Сводное состояние работоспособности и счётчики |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Установить блокировку размещения конечных точек (`{ success, drainRevision }`); запущенные процессы продолжают работать |
| `resumeNode({nodeId, drainRevision})` | Снять блокировку размещения, если у узла есть свежий heartbeat (`<= 30s`) и совпадающий `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Снять блокировку размещения с офлайн-узла и пометить его как офлайн (`admin`) |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
обновление инвентаря и блокировки размещения (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) —
`operator`; `releaseOfflineNode` требует `admin`. Планировщик фиксирует локальную активность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняет проверки HTTP / TCP / БД по запросу.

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
| `getState()` | Полное состояние инфраструктуры (контейнеры, окружение, сети) |
| `listContainers({owner?}?)` | Все управляемые контейнеры (необязательный фильтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Прочитать последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека на предмет сохранения без выполнения согласования |
| `provisionStack` / `inspectHostServices` | Согласовать или проверить инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опросить выбранные юниты хоста без чтения командных строк, логов и учётных данных |
| `selectGatewayModule` | Верифицировать и выбрать проверенный Lua-модуль на сохранённом шлюзе при остановке получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное/наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверками поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |
| `observeStorage` / `storageActivity` | Прочитать локальные запасы хранилища, лимиты монтирования и активные/приостановленные пакетные резервирования хранилища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Проверить, зарезервировать, отправить и урегулировать ограниченные пакетные тикеты хранилища контроллера (`CONTROL_PLANE_ROLES`); поддерживает `observedSettlement: true` в `StorageBatch`/`StorageReservation` и актуальное урегулирование после записи через `settleStorage({ ticket, outcome, snapshot? })` |

Наблюдатели могут читать инвентарь и логи. Запуск, остановка и удаление контейнеров
требуют прав оператора или администратора. Данные подключения, развёртывание, инспекция
хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным
машинам. Настройка ingress, откат перехвата и восстановление требуют `admin`
или `service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Получить список подов |
| `getPod({name, namespace?})` | Получить один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Получить последние строки журналов |
| `listDeployments({namespace?})` | Получить список развёртываний |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Скользящий перезапуск |
| `listServices({namespace?})` | Получить список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется через `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковая передача журналов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Отфильтровать журналы |
| `getLogStats()` | Статистика размера и ротации журналов по приложениям |
| `getIngestionStats()` | Итоговые показатели принятых и отброшенных записей, а также глубина буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Последние `tail` записей, от самых старых к новым (по умолчанию 100) |
| `readLocalLaunchLogs({app, ...})` | Прочитать локальные файлы stdout/stderr запуска (`service_role`) |

`omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание,
что фильтр полнотекстового поиска называется `search`, а не `grep`, и
`streamLogs` работает по принципу опроса — он возвращает страницу,
заканчивающуюся текущим моментом, а не держит подписку открытой.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes`, чтобы проверить зарегистрированную машину, изучить историю её работоспособности или управлять установленным на ней программным обеспечением. Порядок операций описан в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-сеть и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Исправление истории (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка и активация системы | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемое развёртывание бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы времени безотказной работы, который
веб-приложение использует для отрисовки зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell-сценариев, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Мутации должны записывать намерение аудита до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определить пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его ID и историю запусков |
| `getPipeline({id, workspace?})` | Прочитать один пайплайн, его ревизию и возможность условного обновления |
| `listPipelines(query?)` | Получить список зарегистрированных определений (необязательный запрос пагинации/фильтрации) |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при допуске. |
| `deletePipeline({id})` | Удалить пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Принять проверенный запрос однократно или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить выполнение с проверенной контрольной точки, сохраняя завершённую работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить удалённые квитанции запуска без отправки, сохраняя сходимость цели или неизвестный исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же стабильный контракт идентификатора запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным выводом по каждому шагу и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключают вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Проверить репетицию физического восстановления PostgreSQL и её зафиксированные свидетельства |

См. [Автоматизация Xec](./automation.md) для сведений об ограничениях выполнения, проверке ревизий, отмене и восстановлении после сбоев. Шаг `kind: "release"` несёт `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [закреплённые релизные шаги](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администраторам: он собирает декларации начальной загрузки (bootstrap) в ограниченных дочерних процессах и сохраняет последний успешный снимок. Метод возвращает `refreshed` и ошибки по каждому приложению (`failures`), сохраняя предыдущие метаданные при сбое. Операции уровня `viewer` `getTopology` и `getTopologyWorkspace` возвращают источник декларации, время сбора и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие декларациями](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явная операция уровня `viewer`. Она сравнивает сохранённые хеши архивов и число байтов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанции запуска. Её узловой аналог `OmnitronDaemon.inspectInstalledArtifacts({ names })` принимает канонические ключи инвентаря владельца и допускает читателей-людей, а также аутентифицированные сервисные идентификаторы кластера. Обе операции работают только на чтение, ограничены по ресурсам и отсутствуют в опросе состояния. См. [свидетельства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операция уровня `viewer`. Она возвращает проверки предварительных требований с отметками времени, запланированные изменения и явное неподтверждённое покрытие без провижининга и импорта начальных загрузок приложений. Импортированные имена конфигураций разрешаются в ту же область выполнения, что и запуск (`Start`); отчёт сохраняет публичные имена проекта и стека. Параллельные читатели разделяют выполняющуюся инспекцию. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и поузловые квитанции жизненного цикла.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения и топология проекта | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевое рабочее пространство | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` и `migrateRelease` (только для администраторов) проверяют и запускают подготовленные локальные миграции релиза против сохранённых привязок PostgreSQL с покомпонентными журналами (отклоняются методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (только для администраторов) связывает одноразовые счётчики попыток контроллера для возобновляемой отправки релиза, а `checkRelease`/`deployReviewedRelease` принимают `applicationChange` (`{ add }` или `{ returnOf }`) в режиме `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступен только администраторам. Без `review` он формирует предпросмотр перезагрузки шлюза локального рабочего дерева для одиночного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированного чекаута и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки `--keep-infrastructure` на отключённом локальном стеке) проверяет шлюз холодного чекаута без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного дайджеста SHA-256 `review` применяет именно этот переход и записывает в аудит `project.infrastructure.reload-gateway` (включая `retainedStop`, если он передан) без сохранения локальных путей, содержимого файлов или наблюдений воркера.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только администраторам) координируют проверенное восстановление после отклонённой прямой загрузки шлюза. `reviewGatewayPreparation` проверяет оба дерева установленных приложений, прямой селектор, обслуживающее поколение и свидетельство отказа под арендой хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет одиночную повторную попытку только для статики без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочей области. Базовое имя каталога не является запросом на переименование. Остановите запущенные или запускающиеся стеки перед перемещением проекта в другой каталог релиза. Конфигурация будет перезагружена по новому пути при следующем запуске. Отклонённый путь оставляет регистрацию без изменений. Используйте для обновлений неизменяемый каталог релиза; в противном случае изменяемая символьная ссылка `current` может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; CRUD-операции над проектами (`addProject`, `updateProject`, `removeProject`) и стеками (`createStack`, `deleteStack`) — `admin`. Изменения целевого состояния (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` разделяют один и тот же строгий булев режим. Если параметр опущен или равен `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет их и их владение. Строки, числа и `null` недопустимы. Режим является частью дайджеста проверки, плана узла и подписанного разрешения кластера; его переключение аннулирует проверку. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим между перезагрузками страницы и бэкенда. Сохранение инфраструктуры сохраняет выбор релиза, но отключает автоматический запуск приложений, как и полная остановка. Оно не добавляет путь выполнения только для администратора и не даёт роли `viewer` прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операции с шифрованными секретами.

| Метод | Эффект |
| ----- | ------ |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Перечислить ключи (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет без возврата открытого текста |
| `copy({from, to})` | Скопировать секрет между ключами хранилища без раскрытия открытого текста |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (взаимодействие «сервис-сервис», используется в кластерном режиме).

| Метод | Эффект |
| ----- | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Забрать ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь маркированный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельство воркера для исходного тикета. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids, receipt?})` | Подтвердить надёжный приём данных вызывающей стороной |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; доступно для администратора или сервисной учётной записи |
| `acknowledgeReconciliation({proofs})` | Зачесть сохранённые свидетельства по привязанным к полезной нагрузке доказательствам базы данных (только сервисная учётная запись) |

`drainBuffer` и `readUnverifiedMetrics` допускают администраторов и аутентифицированные машины. Только `service_role` может подтвердить выгруженный пакет (`ackDrained`) или зачесть исторические свидетельства. Администраторы проверяют и исправляют записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Передайте `restore: true` для восстановления. Контроллер привязывает каждый пакет к своему аутентифицированному подключению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Промышленная репликация использует аутентифицированное mesh-соединение мастера для получения пакетов `drainBuffer` с каждого ведомого узла. Мастер принимает пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи записываются в журнал как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, достижимость узла и журналы mesh-сети. Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентаризация хоста.

| Метод | Эффект |
| ----- | ------ |
| `getSnapshot({ fresh?, section? }?)` | ЦП хоста, память, точки монтирования, внешние интерфейсы, контейнеры и работающий демон. При свежем чтении происходит ожидание одного общего сбора данных, если кэшированный снимок устарел; передайте `{ fresh: true, section: 'disks' }` для облегчённого `DiskSnapshot`. |

Веб-приложение использует этот метод для карточки сведений о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Эффект |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляции для авторизованных читателей и машинных узлов на мастере |
| `previewReset({ scope })` | `admin` | Предварительный просмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выдача одноразового UUID проверки, действительного в течение 2 минут |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения проверки, очистка выбранных таблиц и фиксация квитанции аудита `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного `TelemetryResetResult` (или `null`) после потери ответа с подтверждением |

Рабочие узлы используют аутентифицированный протокол `OmnitronSync` для репликации логов и метрик; контроллер подтверждает зафиксированные данные (см. [подтверждение репликации](./cluster.md)).

Операции сброса требуют контроллера PostgreSQL с включённым хранилищем аудита (рабочие/ведомые узлы и демоны только с SQLite отклоняют их). Каждая проверка привязывается к `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающей стороны и идентификатору базы данных/таблицы (`oid` и `pg_relation_filenode`), истекает через 120 секунд и расходуется до начала выполнения операций в базе данных.

Общие DTO и runtime-проверки типов экспортируются из `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`. См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и [Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, рабочие узлы и автономные демоны сообщают о своём участии. Зарегистрированный контроллер дополнительно сообщает о своей аренде (lease) в PostgreSQL.

| Метод | Эффект |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, актуальность аренды, наблюдаемый лидер и число узлов |
| `stepDown()` | Локальное понижение статуса и освобождение эпохи этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Все операции чтения требуют прав viewer/operator/admin или сервисной идентичности плоскости управления. Понижение статуса требует прав администратора. Прежние анонимные методы голосования и heartbeat были удалены. Наблюдение аренды не является барьером для удалённых эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запрос распределённых трассировок.

| Метод | Эффект |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Производная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспекция только для чтения |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, смена ролей |
| анонимная   | любой с доступом к сокету          | `ping` и публичные конечные точки входа/сессии |

Методы одного и того же сервиса могут различаться по требуемым ролям:
- `OmnitronAuth.signIn` является анонимным;
  `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего
  (`@Public({ auth: true })`), действуя от собственной идентичности вызывающего
  — а не ограничивается администратором.
- `OmnitronProject.listProjects` требует роли viewer;
  `OmnitronProject.startStack` — роли operator; `OmnitronProject.deleteStack`
  — роли admin.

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

Тот же код работает и с удалённым демоном при замене URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` также экспортирует общие
вспомогательные средства плоскости управления, включая `isLostRpcAcknowledgement` (отличающий
неоднозначную потерю на уровне транспорта от подтверждённого отклонения RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` и
`projectStarterOptions`.

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки должен принимать запросы со смещением порта,
откладывая фоновые задачи с побочными эффектами до явной верификации,
экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция
отфильтровывает исключительно фоновые модули без портов прослушивания или открытой топологии,
применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и
обычные владельцы процессов не могли случайно запустить отложенных обработчиков.

## Антипаттерны {#anti-patterns}

- **Вызов мутирующих методов через публичную плоскость TCP без
  RBAC.** Методы уровня оператора изменяют состояние приложения — открывайте к ним доступ только
  при наличии надлежащей аутентификации.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из
  резервной копии) могут выполняться минутами — предпочитайте паттерны fire-and-forget
  (запуск задачи и последующий опрос статуса) длительному удержанию RPC-вызова.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые рабочие узлы хранят записи репликации в своей исходящей очереди. Контролируйте доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм взаимодействия между
  демонами. Его формат может меняться между релизами без
  предупреждения.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests` для проверки выборки тестов на
запрошенной ревизии проекта перед началом сборки. `prune` (только для администратора) принимает
необязательную область видимости `project`, защищает активные выборы стека (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а также подтверждения рабочих узлов или
потребителей) вместе с историей аудита, отклоняет устаревший параметр `apply: true` и требует
64-символьный шестнадцатеричный дайджест `review`, возвращённый его предварительным просмотром, перед удалением артефактов. Выполнение сборки и состояние артефактов отделены от истории
развёртывания. См. рабочий процесс в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет `available` и `list`, оба доступны только администраторам.
Проверяйте доступность перед тем, как трактовать пустой результат как доказательство того, что никакая
операция не выполнялась. Журнал аудита фиксирует, кто запрашивал изменения плоскости управления
и каковы были их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. См. [Доступ к Console](./access.md) для подробностей о транзакциях, аудите и отзыве сессий.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. См. [Рабочее пространство SSH](./terminal.md) для информации о владении, проверке хоста и ограниченном бинарном вводе-выводе. Оба сервиса зарегистрированы на мастере; они не являются API для управления пользователями приложений.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активная сессия пользователя / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — это административный API только для мастера: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия пользователя; мутации и чтение содержимого требуют указания намерения для аудита.

`OmnitronFileNode.invoke` работает на каждом узле и принимает типизированный файловый протокол v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ на уровне ОС, приватную подготовку и устойчивые квитанции записи. Он не является RPC-прокси для браузера или приложений. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на получателе в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют владение и допуск перед применением эффекта. Их устойчивые
квитанции доступны контроллеру после транспортного сбоя.

`OmnitronProject` также координирует прошедшие проверку аддитивные миграции PostgreSQL
через шесть методов (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию писателя
и устойчивое сохранение результата независимому локальному сервису получателя на Unix-сокете
`OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно
предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с
`OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении приватных входящих уведомлений
через Netron (`daemon.inbox_changed`). Мутации контейнеров в
`OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы
устаревшее действие не могло сработать на пересозданном контейнере. См.
[Проверенные аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Смотрите также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель авторизации
- [Архитектура](./architecture.md) — где располагаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из методов здесь
- [Console](./console.md) — веб-приложение использует те же сервисы
