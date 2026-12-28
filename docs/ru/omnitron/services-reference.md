---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы и роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификаторы сервисов и количество публичных методов для [индексированного исходного кода](../reference/api-index.mdx). Набор вызовов, доступных клиенту, определяется ролями, транспортными ограничениями и включёнными модулями. Локальный администратор и зарегистрированный пир используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Перепроверьте эту страницу из корня репозитория веб-сайта, заменив путь из примера
на ваш отдельно полученный рабочий каталог исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки состояния Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям (типовое) |
| ---- | ------------------------------ | ------ | ------------------------------ |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение плоскости управления (статус); локальный Unix-администратор (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие права) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + живая пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отметки о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Чтение для viewer и изменение инвентаря для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают графы и отправляют предложения для комнат. Администраторы управляют активациями, доставками и отметками о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет подтверждение получения от принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированный идентификатор сервиса и допуск передачи для проверки пира и подтверждения получения. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Инвентарь для viewer, управление контейнерами для operator, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов логов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Инвентарь для viewer, операции с бандлами для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет свой зарегистрированный идентификатор, подпись или специфическое для церемонии подтверждение. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + живая пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Чтение и проверка для viewer, запуск/остановка для operator, управление регистрациями, локальными перезагрузками шлюза, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных для администратора |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, логи, сборка и аттестация для operator, очистка (pruning) и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты с областью действия хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------------------ | ------ | -------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | аутентифицированное чтение и уход администратора с роли лидера (step-down) |

А также основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | --------------------- | ------ | -------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанный — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой защищённый ролями фасад метрик и импортирует сервис проверки состояния Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | --------------------- | ------ | -------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer / плоскости управления (включая `getStorageStatus`); `flush` для operator / плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение к плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Утилита сообщает о выявленной открытой поверхности как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат PascalCase вида `Omnitron<Subsystem>` без
суффикса версии. `Health@1.0.0` — исключение, и его переименование не планируется:
это собственный версионированный формат Netron, объявляемый пакетом
`@omnitron-dev/titan-health` для каждого приложения, которое импортирует этот
модуль, поэтому Omnitron не может его изменить. Запрашивайте его вместе с
суффиксом.

## Что перечисляет `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в лог имеющиеся у него идентификаторы.
Этот список является **надмножеством** данной страницы: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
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

Именно так работают под капотом CLI и веб-приложение. Типизированные клиентские
интерфейсы публикуются из подпути `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); остальные сервисы можно запрашивать
без типизации через `queryInterface(serviceId)`.

## Сводка по каждому сервису {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts`
и в импортируемых там типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для заданных оператором порогов (метрика
превысила значение, приложение аварийно завершилось N раз и т. д.).

| Метод | Действие |
| ----- | -------- |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный параметр `expectedRevision` защищает от одновременных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Сработавшие события оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts({limit?, inboxFor?})` | Активные в данный момент, неразрешённые оповещения (передайте `inboxFor`, чтобы спроецировать состояние прочтения для конкретного пользователя) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении уведомлений во входящих для конкретного пользователя (`viewer`+) |
| `getSummary()` | Сводные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ----- | -------- |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Вывести список собственных активных сессий вызывающей стороны |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` имеют атрибут `allowAnonymous` (учётными данными выступает идентификатор сессии или токен).
Методы `getActiveSessions` и `changePassword` отмечены как
`@Public({ auth: true })` — любой аутентифицированный клиент работает со
своей собственной учётной записью (без ограничения ролью `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование.

| Метод | Действие |
| ----- | -------- |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зафиксировать для одного стека `storage-objects` (с явным бакетом) или `tor-keys` |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Вывести список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, результаты выполнения расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Незавершённые квитанции операций резервного копирования и восстановления, включая проверенные резервные копии с неизвестным исходом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точно указанной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не воспроизводит эффект операции повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование при сохранении неизвестного исхода и ограничения на восстановление; доступно начиная с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роль
`viewer`; любая мутация требует `admin`.

Идентификатор операции определяет одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте последнюю квитанцию
перед отменой или сверкой: при изменившейся ревизии запрос будет отклонён. Отмена
может вернуть статус `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые в ходе восстановления. Сверка анализирует
зафиксированный ресурс выполнения; она не может вывести заключение об успехе по отсутствующему процессу или
повторно воспроизвести неподтверждённую операцию. Проверка администратором фиксирует аутентифицированного субъекта
и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. См.
[проверку резервных копий с неизвестным исходом](./cli.md#backup-unknown-review), чтобы узнать о допуске в онлайн/офлайн-режимах
и требовании совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций на уровне отдельных приложений.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет вызов: используйте рабочий процесс развёртывания релиза или стека |
| `rollback({app, deployedBy?})` | Отклоняет вызов до каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов на уровне отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство реализованного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение управляемых Omnitron целей в Docker и по SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканирование локального Docker |
| `discoverNodes({hosts})` | SSH-сканирование указанных хостов |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь для получения обновлений интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удалить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны для роли `viewer`. Публикация осуществляется внутри демона.

Типизированные константы каналов и полезная нагрузка событий экспортируются из `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — включая `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, а также типы `DaemonEvent<T>` и `EventChannel`):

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

Межузловые операции с парком машин: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Инспектировать один узел |
| `getSummary()` | Сводка состояния и счётчиков |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить или понизить роль узла |
| `drainNode({nodeId})` | Вывести рабочие нагрузки с узла |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`; операции изменения (`registerNode`, `removeNode`, `setRole`, `drainNode`) — роль `operator`. Планировщик фиксирует локальную активность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняют HTTP-, TCP- и DB-пробы по запросу.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres, Redis и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь подготовленной инфраструктуры, управление контейнерами и входящий трафик (ingress), принадлежащий хосту.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Вывести последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека для сохранения без её согласования (reconcile) |
| `provisionStack` / `inspectHostServices` | Согласовать или инспектировать инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опрашивать выбранные юниты хоста без чтения командных строк, логов и учётных данных |
| `selectGatewayModule` | Проверить и выбрать проверенный Lua-модуль на сохранённом шлюзе при остановке получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress либо прочитать настроенное/наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверкой поколения (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват управления с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |

Пользователи с ролью `viewer` могут читать инвентарь и логи. Запуск, остановка и удаление контейнеров требуют роль `operator` или `admin`. Данные подключения, подготовка инфраструктуры, инспектирование хоста и выбор шлюза доступны операторам (`operator`), администраторам (`admin`) и аутентифицированным машинам. Настройка ingress, откат перехвата управления и восстановление требуют роль `admin` или `service_role`. Учётная запись сервиса предоставляет доступ только к тем методам, которые её допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Получить последние строки логов |
| `listDeployments({namespace?})` | Список развёртываний (Deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Плавный перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется командами `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковое чтение логов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтровать логи |
| `getLogStats()` | Размер логов и статистика ротации по приложениям |
| `getIngestionStats()` | Общее число принятых / отброшенных записей и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей, начиная со старых (по умолчанию 100) |
| `readLocalLaunchLogs({app, ...})` | Прочитать локальные файлы запуска stdout/stderr (`service_role`) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что полнотекстовый фильтр называется `search`, а не `grep`, и `streamLogs` работает в режиме опроса — возвращает страницу с границей по текущему моменту времени, не удерживая открытую подписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, просмотра истории её состояния или управления её программным обеспечением. Порядок операций описан в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентарь | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Разное | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Исправление истории (`admin`) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка и активация системы | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемый выкат бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы доступности (uptime-bar), который веб-приложение использует для отрисовки зелёных, жёлтых и красных индикаторов доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация на базе Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Все методы требуют роль `admin`; человеческая сессия повторно валидируется на границе сервиса. Изменяющие операции должны зафиксировать намерение аудита до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определить пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохраняя его идентификатор и историю запусков |
| `getPipeline({id})` | Прочитать один пайплайн, его ревизию и возможность условного обновления |
| `listPipelines()` | Перечислить все зарегистрированные определения |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при допуске. |
| `deletePipeline({id})` | Удалить пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Захватить проверенный запрос один раз либо восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить выполнение с проверенной контрольной точки, сохраняя завершённую работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить удалённые квитанции запуска без диспетчеризации, сохраняя сходимость цели или неизвестный исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт стабильного идентификатора запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным пошаговым выводом и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключают вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Проинспектировать репетицию физического восстановления PostgreSQL и её зафиксированные свидетельства |

Ограничения выполнения, проверка ревизий, отмена и восстановление после сбоев описаны в разделе [Автоматизация Xec](./automation.md). Шаг с `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [шаги с закреплённым релизом](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агентов.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Метод `refreshTopologyMetadata({ project, stack? })` доступен только администраторам: он захватывает декларации начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Он возвращает `refreshed` и список `failures` по каждому приложению, сохраняя предыдущие метаданные при сбое. Методы `getTopology` и `getTopologyWorkspace` для роли `viewer` сообщают источник декларации, время захвата и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие деклараций](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — это явная операция с правами `viewer`. Она сравнивает хэши и размеры в байтах сохранённых архивов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её аналог на уровне узла, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаря владельца и допускает как пользователей с правами чтения, так и аутентифицированные сервисные идентификаторы кластера. Обе операции работают только на чтение, ограничены по ресурсам и не участвуют в опросе статуса. См. [доказательства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — это операция с правами `viewer`. Она возвращает проверки предварительных требований с отметками времени, запланированные изменения и явное непроверенное покрытие без выделения ресурсов и импорта кода начальной загрузки приложений. Импортированные имена конфигураций разрешаются в ту же область среды выполнения, что и при запуске (`Start`); отчёт сохраняет публичные имена проекта и стека. Одновременные запросы на чтение совместно используют уже выполняемую инспекцию. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и квитанции жизненного цикла по каждому узлу.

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
| Маршрутизация и передача на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Метод `reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
доступен только администраторам. Без параметра `review` он формирует предварительный просмотр локальной перезагрузки шлюза из рабочего дерева
для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git
относительно смонтированной рабочей копии и сохранённого контейнера (`operation: 'reload'` или
`'adopt'`). Передача возвращённого 64-символьного дайджеста SHA-256 `review` применяет
именно этот переход и записывает событие аудита `project.infrastructure.reload-gateway` без
сохранения локальных путей, содержимого файлов или наблюдений воркера.

Методы `reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только администраторам)
координируют проверенное восстановление после отклонённой прямой загрузки шлюза.
`reviewGatewayPreparation` проверяет оба дерева установленных приложений, прямой
селектор, обслуживающее поколение и доказательства отказа под арендой хоста, возвращая
`{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications`
выполняет одну повторную попытку только для статики без переустановки приложений, изменения
селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя
имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочей области.
Базовое имя каталога не является запросом на переименование. Остановите запущенные или запускающиеся стеки перед
перемещением проекта в другой каталог релиза. Конфигурация перезагружается по
новому пути при следующем запуске. Если путь отклонён, регистрация остаётся без изменений.
Используйте неизменяемый каталог релиза для обновлений; иначе изменяемая символическая ссылка `current` может
привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль
`viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — роль `operator`; CRUD-операции для проектов
(`addProject`, `updateProject`, `removeProject`) и стеков
(`createStack`, `deleteStack`) — роль `admin`. Изменения целевого состояния (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) также требуют роль `admin`. Они сохраняют целевое намерение,
а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и
`stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий
булев режим. При отсутствии параметра или значении `false` контейнеры стека удаляются после остановки
приложений; при `true` они и их владение сохраняются. Строки, числа и `null`
недопустимы. Этот режим входит в дайджест проверки, план узла и подписанное разрешение
кластера; его изменение аннулирует проверку. Подтверждённая квитанция о сохранении фиксирует
`keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`.
Публичное поле `stopOperation.keepInfrastructure` сохраняет выбранный режим при обновлении страницы
и перезапуске бэкенда. Сохранение инфраструктуры оставляет выбранный релиз, но отключает автоматический
запуск приложений — так же, как и полная остановка. Оно не добавляет путь выполнения только для администратора
и не даёт роли `viewer` прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операции для зашифрованных секретов.

| Метод | Действие |
| ----- | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет без возврата его открытого текста |
| `copy({from, to})` | Скопировать секрет между ключами хранилища без раскрытия его открытого текста |

Всегда требует роль `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (межсервисное взаимодействие, используется в
кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Получить ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь на воркере маркированный тестовый инцидент для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать доказательства воркера для исходного тикета. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, которые вызывающая сторона надёжно приняла |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; требуется роль администратора или сервисный идентификатор |
| `acknowledgeReconciliation({proofs})` | Зафиксировать сохранённые доказательства по привязанным к полезной нагрузке доказательствам базы данных (только сервисный идентификатор) |

Методы `drainBuffer` и `readUnverifiedMetrics` принимают запросы от администраторов и аутентифицированных машин. Только `service_role` может подтвердить выгруженный пакет или зафиксировать исторические доказательства. Администраторы инспектируют и исправляют записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется инспекция. Передайте `restore: true` для исправления. Контроллер привязывает каждый пакет к его аутентифицированному подключению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Продакшн-репликация использует аутентифицированное mesh-подключение мастера для получения
пакетов `drainBuffer` от каждого подчинённого узла. Мастер принимает и записывает пакет перед вызовом
`ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения.
Отклонённые записи остаются в очереди ожидания. Окончательно отброшенные записи записываются в журнал как
ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее
подтверждение, доступность узла и журналы mesh-сети.
Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентарь хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh? }?)` | ЦП, память, точки монтирования, внешние интерфейсы, контейнеры и запущенный демон хоста. При запросе свежего снимка операция ожидает одного общего сбора данных, если кэшированный снимок устарел. |

Веб-приложение использует это для карточки с информацией о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` возвращает статистику ретрансляции авторизованным читателям и машинным узлам-партнёрам на мастере. Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик. Контроллер подтверждает зафиксированные данные. См. [доказательства репликации](./cluster.md).

Администратор проверяет затрагиваемые таблицы через `previewReset({ scope })` и подтверждает сброс через `resetHistory({ scope, review })`. Контроллер записывает квитанцию в той же транзакции. Получить её можно через `resetReceipt({ scope, review })`. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии. Включённый в кластер контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Действие |
| ----- | -------- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, свежесть аренды, наблюдаемый лидер и количество узлов-партнёров |
| `stepDown()` | Понизить статус локально и освободить эпоху этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую свежую аренду |

Все операции чтения требуют роль viewer/operator/admin или сервисный идентификатор плоскости управления.
Понижение статуса требует прав администратора. Прежние
анонимные методы голосования и пульса (heartbeat) были удалены. Наблюдение за арендой не
является барьером (fence) для удалённых эффектов; см. [координация кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запросы распределённых трассировок.

| Метод | Действие |
| ----- | -------- |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Отфильтровать по сервису / длительности / статусу / временному диапазону |
| `getServiceMap()` | Производная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль | Участники | Типичные возможности |
| --- | --- | --- |
| `viewer` | `viewer`, `operator`, `admin` | Просмотр в режиме только для чтения |
| `operator` | `operator`, `admin` | Управление жизненным циклом и масштабированием |
| `admin` | только `admin` | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| анонимный | любой пользователь с доступом к сокету | `ping` и публичные конечные точки входа и сессий |

Методы одного и того же сервиса могут требовать разные роли:
- `OmnitronAuth.signIn` является анонимным;
  `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего клиента
  (`@Public({ auth: true })`), работая с собственной идентификацией вызывающей стороны
  — доступ не ограничен только администраторами.
- `OmnitronProject.listProjects` относится к уровню viewer;
  `OmnitronProject.startStack` — к уровню operator; `OmnitronProject.deleteStack`
  — к уровню admin.

## Запросы к сервису из вашего кода {#querying-a-service-from-your-code}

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

Тот же код работает и с удалённым демоном — достаточно заменить URL
(`tcp://server:9700`).

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Если запечатанный артефакт начальной загрузки должен принимать запросы со смещением порта,
откладывая фоновые задачи с побочными эффектами до явной проверки,
экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция
отфильтровывает исключительно фоновые модули без прослушиваемых портов или открытой топологии,
применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и
обычные владельцы процессов не могли случайно запустить отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих методов через публичную плоскость TCP без
  RBAC.** Методы уровня оператора изменяют состояние приложения — открывайте их только
  при наличии надлежащей аутентификации.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из
  резервной копии) могут выполняться минутами — предпочитайте шаблон «запустил и забыл»
  (запуск выполнения и последующий опрос статуса) вместо долго удерживаемого RPC-соединения.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своей исходящей очереди. Отслеживайте доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм
  взаимодействия между демонами. Его структура может меняться между релизами без
  предупреждения.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests` для просмотра выборки тестов на
запрашиваемой ревизии проекта перед запуском сборки. Выполнение сборки и состояние артефактов отделены от истории
развёртываний. Подробное описание рабочего процесса см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам.
Проверяйте доступность перед тем, как интерпретировать пустой результат как доказательство того, что
операции не выполнялись. Журнал аудита фиксирует, кто запрашивал изменения плоскости управления
и каковы были их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробнее о транзакциях, аудите и отзыве доступа см. в разделе [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении, проверке хоста и ограниченном двоичном вводе-выводе см. в разделе [Рабочее пространство SSH](./terminal.md). Оба сервиса регистрируются на мастере; они не являются API для управления пользователями приложений.

## Дополнительные методы сервисов демона {#additional-daemon-service-methods}

| Сервис | Публичные методы |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Сервисы файлового рабочего пространства {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активная сессия человека / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная идентификация mesh-сети |

`OmnitronFiles` — это доступный только на мастере административный API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; изменения и чтение содержимого требуют указания цели для аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол версии v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ на уровне ОС, приватную промежуточную область и надёжные квитанции записи. Это не RPC-прокси для браузера или приложения. См. [Файловое рабочее пространство](./files.md).


Операции остановки получателя, возобновления, маршрутизации и передачи управления в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют владение и допуск перед применением эффекта. Их надёжные
квитанции остаются доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует рецензируемые аддитивные миграции PostgreSQL
с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию писателя
и надёжное сохранение результата независимому локальному
сервису `OmnitronPreservedDataOwner` на Unix-сокете получателя (`serveMigrationDataOwner`
из `@omnitron-dev/omnitron/recovery-review`). Кроме того, `OmnitronFlows`
предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с
`OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении приватных входящих уведомлений
через Netron (`daemon.inbox_changed`). Изменения контейнеров в
`OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), благодаря чему
устаревшее действие не сможет повлиять на пересозданный контейнер. См.
[Рецензируемые аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель аутентификации
- [Архитектура](./architecture.md) — где размещаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из описанных здесь методов
- [Console](./console.md) — веб-приложение использует те же сервисы
