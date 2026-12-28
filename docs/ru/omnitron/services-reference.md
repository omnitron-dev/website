---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификатор сервиса и количество публичных методов для [индексированного исходного кода](../reference/api-index.mdx). Роли, ограничения транспорта и включённые модули определяют, какие вызовы может выполнять клиент. Локальный администратор и зарегистрированный узел используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Перепроверьте эту страницу из корневого каталога репозитория веб-сайта, заменив пример пути
на отдельно полученную рабочую копию исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки состояния Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по роли (типичное) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение control-plane (статус); локальный Unix-администратор (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие права) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная сессия пользователя / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные уведомления о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанное (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | чтение для viewer и изменение инвентаря для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают графы и отправляют предложения в комнату. Администраторы управляют активациями, доставками и уведомлениями о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентификация сервиса и допуск передачи для проверки узла и квитанции. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | инвентарь для viewer, управление контейнерами для operator, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов логов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | инвентарь для viewer, операции с пакетами для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированную идентификацию, подпись или доказательство конкретной церемонии. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная сессия пользователя / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | чтение и проверка для viewer, запуск/остановка для operator, управление регистрациями, локальные перезагрузки шлюза, проверенные аддитивные миграции PostgreSQL и протокол получателя машинных учётных данных для admin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | инвентарь для viewer, предварительный просмотр тестов, логи, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты в пределах хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение control-plane, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по роли |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и передача полномочий администратором |

Плюс основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанное — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой фасад метрик, защищённый ролями, и импортирует сервис проверки состояния Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | чтение для viewer/control-plane (включая `getStorageStatus`); `flush` для operator/control-plane; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение control-plane |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Он сообщает о наблюдаемой доступности как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат PascalCase `Omnitron<Subsystem>` без
суффикса версии. `Health@1.0.0` — исключение, и переименовывать его не планируется:
этот идентификатор представляет собой собственную версионированную форму Netron, объявленную в
`@omnitron-dev/titan-health` для каждого приложения, импортирующего этот
модуль, поэтому Omnitron не может его изменить. Запрашивайте его с указанием
суффикса.

## Что перечисляет `availableServices` {#what-availableservices-lists}

Когда `query_interface` завершается ошибкой, демон записывает в лог имеющиеся у него идентификаторы.
Этот список является **надмножеством** данной страницы: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не доказывает, что это сервис демона, а его отсутствие
на этой странице не означает наличие пробела в документации.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI и веб-приложение делают именно это «под капотом». Типизированные клиентские
интерфейсы публикуются из подпути `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); другие сервисы можно запрашивать
без типизации через `queryInterface(serviceId)`.

## Сводка по каждому сервису {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts`
и в импортируемых оттуда типах `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для заданных оператором порогов (метрика
превышает значение, приложение упало N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Задать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Частично обновить правило (необязательный `expectedRevision` защищает от одновременных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts({limit?, inboxFor?})` | Активные в данный момент, неразрешённые оповещения (передайте `inboxFor` для проекции состояния прочтения по пользователям) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить уведомления о прочтении во входящих оповещениях пользователя (`viewer`+) |
| `getSummary()` | Сводные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выдача JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Вывести список собственных активных сессий вызывающего |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` являются `allowAnonymous` (учётными данными выступает идентификатор сессии / токен). `getActiveSessions` и `changePassword` помечены
`@Public({ auth: true })` — доступно любому аутентифицированному вызывающему для работы со
своей собственной учётной записью (без ограничения по роли admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовая резервная копия одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Сохранить `storage-objects` одного стека (явно указанный бакет) или `tor-keys` |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Вывести список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи данных для баз данных, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие квитанции резервного копирования и восстановления, включая рассмотренные резервные копии с неизвестным исходом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точной рассмотренной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не повторяет эффект |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новую резервную копию при сохранении неизвестного исхода и ограничения на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роли
`viewer`; любое изменение требует роли `admin`.

Идентификатор операции определяет одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте актуальную квитанцию
перед отменой или сверкой: изменённая ревизия будет отклонена. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые при восстановлении. Сверка анализирует
зафиксированный ресурс выполнения; она не может вывести факт успеха из отсутствующего процесса или
повторно выполнить неподтверждённую операцию. Административное рассмотрение фиксирует аутентифицированного субъекта
и точную ревизию; оно не сертифицирует архив и не останавливает исполнитель. См.
[рассмотрение резервных копий с неизвестным исходом](./cli.md#backup-unknown-review) для правил допуска в режиме онлайн/офлайн
и требований к совместимости среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций по отдельным приложениям.

| Метод | Эффект |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отказывает: используйте рабочий процесс развёртывания релиза или стека |
| `rollback({app, deployedBy?})` | Отказывает до любых изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются свидетельством артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство выполненного развёртывания.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron через Docker и SSH.

| Метод | Эффект |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Сканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь для
получения обновлений интерфейса в реальном времени.

| Метод | Эффект |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Отменить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны наблюдателям. Публикация выполняется внутри демона.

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

Межузловые операции с парком машин: регистрация узлов, вывод из эксплуатации, назначение ролей.

| Метод | Эффект |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Проверить один узел |
| `getSummary()` | Сводное состояние и статистика |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Вытеснить рабочие нагрузки с узла |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
операции изменения (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
`operator`. Планировщик фиксирует локальную активность относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки состояния — запускает HTTP-, TCP- и БД-проверки по требованию.

| Метод | Эффект |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres, Redis и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентаризация развёрнутой инфраструктуры, управление контейнерами и хостовым ingress.

| Метод | Эффект |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Получить последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека для сохранения без её приведения к целевому состоянию |
| `provisionStack` / `inspectHostServices` | Развернуть или проинспектировать инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опрашивать выбранные юниты хоста без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверить и выбрать проверенный Lua-модуль на сохранённом шлюзе в рамках остановки получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное и наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверкой поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |

Наблюдатели могут читать инвентаризацию и логи. Запуск, остановка и удаление контейнеров
требуют прав оператора или администратора. Получение данных подключения, развёртывание,
инспектирование хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным
машинам. Настройка ingress, откат перехвата и восстановление требуют роль `admin`
или `service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Эффект |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Последние строки логов |
| `listDeployments({namespace?})` | Список деплойментов |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Скользящий перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Используется командой `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковая передача логов.

| Метод | Эффект |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтровать логи |
| `getLogStats()` | Статистика размера и ротации логов по приложениям |
| `getIngestionStats()` | Общее число принятых и отброшенных записей и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей, начиная со старых (по умолчанию 100) |
| `readLocalLaunchLogs({app, ...})` | Прочитать локальные файлы stdout/stderr запуска (`service_role`) |

`omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
фильтр полнотекстового поиска называется `search`, а не `grep`, и `streamLogs` работает
как опрос — он возвращает страницу записей вплоть до текущего момента и не держит
подписку открытой.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, просмотра истории её состояния или управления её программным обеспечением. Порядок операций см. в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Исправление истории (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учения по доставке оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка и активация системы | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемый выкат бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы доступности, который веб-приложение использует для отрисовки
зелёных, жёлтых и красных индикаторов доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Операции изменения должны зафиксировать намерение в журнале аудита до вступления в силу.

| Метод | Эффект |
| ------ | ------ |
| `createPipeline(definition)` | Определить пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его ID и историю запусков |
| `getPipeline({id})` | Прочитать один пайплайн, его ревизию и возможность условного обновления |
| `listPipelines()` | Вывести список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при приёмке. |
| `deletePipeline({id})` | Удалить пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Захватить проверенный запрос ровно один раз или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить выполнение с проверенной контрольной точки, сохраняя завершённую работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить квитанции удалённого запуска без диспетчеризации, сохранив сходимость к целевому состоянию или неопределённый исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт со стабильным ID запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным выводом по шагам и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; не включают вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Проверить репетицию физического восстановления PostgreSQL и зафиксированные её свидетельства |

Ограничения выполнения, проверку ревизий, отмену и восстановление после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг с `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Исполняемый файл предоставляет проверенный резидентный владелец. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. раздел [закреплённые шаги релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агентов.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администраторам: он захватывает объявления начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Метод возвращает `refreshed` и ошибки `failures` по каждому приложению, сохраняя предыдущие метаданные при сбое. Методы `getTopology` и `getTopologyWorkspace` для наблюдателей сообщают источник объявлений, время захвата и предупреждения о покрытии без импорта кода начальной загрузки. См. раздел о [покрытии объявлений](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — это явная операция для наблюдателей. Она сравнивает сохранённые хеши архивов и число байтов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её узловой аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаризации владельца и допускает как пользователей с правом чтения, так и аутентифицированные сервисные идентичности кластера. Обе операции работают только на чтение, ограничены по ресурсам и отсутствуют в опросе статуса. См. раздел о [свидетельствах релизов](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — это операция для наблюдателей. Она возвращает проверки предварительных требований с отметками времени, планируемые изменения и явный список неподтверждённого покрытия без подготовки окружения или импорта модулей начальной загрузки приложений. Импортированные имена конфигурации разрешаются в ту же область среды выполнения, что и при запуске; отчёт сохраняет публичные имена проекта и стека. Одновременные запросы на чтение совместно используют уже выполняемую проверку. См. раздел о [готовности перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, управление владением инфраструктурой и поузловые квитанции жизненного цикла.

| Категория методов | Методы |
| --------------- | ------- |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения проекта и топология | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевое рабочее пространство | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентаризация стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релизов | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграции и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступен только администраторам. Без `review` он формирует предварительный просмотр перезагрузки шлюза из локального рабочего дерева для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированной рабочей копии и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки с `--keep-infrastructure` на отключённом локальном стеке) проверяет шлюз холодной рабочей копии без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного SHA-256 дайджеста `review` применяет именно этот переход и записывает событие аудита `project.infrastructure.reload-gateway` (включая `retainedStop`, если он указан), не сохраняя локальные пути, содержимое файлов или наблюдения воркеров.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только администраторам)
координируют проверенное восстановление после отклонённой прямой загрузки шлюза.
`reviewGatewayPreparation` проверяет оба установленных дерева приложений, прямой
селектор, обслуживаемое поколение и свидетельства отказа под арендой хоста, возвращая
`{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications`
выполняет одну повторную попытку только со статикой без переустановки приложений, изменения
селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя
имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочего пространства.
Базовое имя каталога не является запросом на переименование. Остановите запущенные или запускающиеся стеки перед
переносом проекта в другой каталог релиза. Конфигурация перезагружается по
новому пути при следующем запуске. При отклонённом пути регистрация остаётся без изменений.
Используйте для обновлений неизменяемый каталог релиза; в противном случае изменяемая символическая ссылка `current`
может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль
`viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; операции CRUD для проектов
(`addProject`, `updateProject`, `removeProject`) и CRUD для стеков
(`createStack`, `deleteStack`) — `admin`. Изменения целевого состояния (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) также требуют `admin`. Они сохраняют целевое намерение,
а не исполняемую конфигурацию развёртывания. См. [контракт рабочего пространства](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и
`stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий
логический режим. Если параметр опущен или равен `false`, контейнеры стека удаляются после остановки
приложений; значение `true` сохраняет их и их владение. Строки, числа и `null`
недопустимы. Этот режим является частью дайджеста проверки, плана узла и подписанного
разрешения кластера; его переключение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует
`keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`.
Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим через перезагрузки
страницы и бэкенда. Сохранение инфраструктуры сохраняет выбор релиза, но отключает автоматический
запуск приложений, как и полная остановка. Оно не добавляет путь выполнения только для администраторов
и не даёт наблюдателю прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Операции CRUD для зашифрованных секретов.

| Метод | Действие |
| ------ | ------ |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет, не возвращая его в открытом виде |
| `copy({from, to})` | Скопировать секрет между ключами хранилища, не раскрывая его в открытом виде |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (взаимодействие сервис-сервис, используется в
режиме кластера).

| Метод | Действие |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Получить ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь маркированный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера по исходному тикету. Оба метода учений требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, которые вызывающая сторона надёжно приняла |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; требуется администратор или сервисная идентичность |
| `acknowledgeReconciliation({proofs})` | Зафиксировать сверку сохранённых свидетельств по привязанным к полезной нагрузке доказательствам базы данных (только сервисная идентичность) |

`drainBuffer` и `readUnverifiedMetrics` принимают администраторов и аутентифицированные машины. Только `service_role` может подтвердить выгруженный пакет или зафиксировать сверку исторических свидетельств. Администраторы проверяют и исправляют записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Для исправления передайте `restore: true`. Контроллер привязывает каждый пакет к его аутентифицированному соединению с узлом. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Рабочая репликация использует аутентифицированное mesh-соединение главного узла для получения
пакетов `drainBuffer` от каждого подчинённого узла. Главный узел принимает пакет перед вызовом
`ackDrained`; ожидающие записи остаются доступными для повторной попытки до тех пор, пока не будут подтверждены.
Отклонённые записи остаются в очереди ожидания. Окончательно отброшенные записи регистрируются в журнале как
ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее
подтверждение, доступность узлов и журналы mesh-сети.
Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентаризация хоста.

| Метод | Действие |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ЦП хоста, память, точки монтирования, внешние интерфейсы, контейнеры и запущенный демон. При запросе актуальных данных вызов ожидает одного общего сбора, если кэшированный снимок устарел. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Эффект |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляции для авторизованных читателей и машинных узлов на master-узле |
| `previewReset({ scope })` | `admin` | Предпросмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выпуск одноразового UUID проверки, действительного 2 минуты |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения, очистка выбранных таблиц и фиксация записи аудита `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного результата `TelemetryResetResult` (или `null`) при потере ответного подтверждения |

Рабочие узлы используют аутентифицированный протокол `OmnitronSync` для репликации логов и метрик; контроллер подтверждает зафиксированные данные (см. [подтверждение репликации](./cluster.md)).

Операции сброса требуют контроллера PostgreSQL с включённым хранилищем аудита (рабочие/ведомые узлы и демоны только с SQLite отклоняют их). Каждая проверка привязывается к `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающей стороны и идентификатору базы данных/таблицы (`oid` и `pg_relation_filenode`), истекает через 120 секунд и расходуется до начала выполнения операций в базе данных.

Общие DTO и runtime-проверки типов экспортируются из `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`. См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и [Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, рабочие узлы и автономные демоны сообщают о своём участии. Зарегистрированный контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Эффект |
| --- | --- |
| `getClusterState()` | Полномочия, причина, сохранённая эпоха, актуальность аренды, наблюдаемый лидер и количество узлов |
| `stepDown()` | Локальное понижение статуса и освобождение эпохи этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Все операции чтения требуют прав `viewer`/`operator`/`admin` или сервисной учётной записи плоскости управления. Понижение статуса требует прав администратора. Прежние анонимные методы голосования и heartbeat были удалены. Наблюдение за арендой не является барьером для удалённых эффектов; см. [координация кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Сбор и запрос распределённых трассировок.

| Метод | Эффект |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Одна трассировка |
| `queryTraces(filter)` | Фильтрация по сервису / длительности / статусу / временному диапазону |
| `getServiceMap()` | Вычисленная топология вызовов сервисов |

## Обзор ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспекция только для чтения |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, смена ролей |
| anonymous   | любой клиент с доступом к сокету   | `ping` и публичные конечные точки входа и сессий |

Методы одного и того же сервиса могут различаться по требуемой роли:
- `OmnitronAuth.signIn` является анонимным; `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего клиента (`@Public({ auth: true })`) и работает с собственной учётной записью вызывающего — без ограничения только для администраторов.
- `OmnitronProject.listProjects` доступен с ролью `viewer`; `OmnitronProject.startStack` требует `operator`; `OmnitronProject.deleteStack` требует `admin`.

## Запрос к сервису из вашего кода {#querying-a-service-from-your-code}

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

Тот же код работает с удалённым демоном при замене URL (`tcp://server:9700`).

### Объявления начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки должен принимать запросы на сдвинутом порту, откладывая фоновые задачи с побочными эффектами до явной проверки, экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция отфильтровывает исключительно фоновые модули без портов прослушивания или открытой топологии, применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и обычные владельцы процессов не могли случайно запустить отложенные рабочие процессы.

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих методов по публичному TCP-уровню без RBAC.** Методы уровня `operator` изменяют состояние приложения — открывайте их только при наличии надлежащей авторизации.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из резервной копии) могут выполняться минутами — предпочитайте шаблон «запустил и забыл» (запуск операции и опрос статуса) долгому удержанию RPC-вызова.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые рабочие узлы хранят записи репликации в своём outbox. Отслеживайте доставку через зарегистрированный узел и его подтверждения сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм взаимодействия между демонами. Его структура может меняться между релизами без предварительного уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и `deployments`. Операторы могут использовать `previewTests`, чтобы просмотреть выборку тестов для запрашиваемой ревизии проекта перед запуском сборки. Выполнение сборки и состояние артефактов отделены от истории развёртываний. Рабочий процесс см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам. Проверяйте доступность, прежде чем интерпретировать пустой результат как доказательство того, что никакая операция не выполнялась. Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления и их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. См. [Доступ к Console](./access.md) для сведений о транзакциях, аудите и отзыве сессий.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. См. [Рабочее пространство SSH](./terminal.md) для сведений о владении, проверке хоста и ограниченном бинарном вводе-выводе. Оба сервиса регистрируются на master-узле; они не являются API управления пользователями приложений.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — это API администратора, доступный только на master-узле: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; для мутаций и чтения содержимого требуется намерение аудита.

`OmnitronFileNode.invoke` работает на каждом узле и принимает типизированный файловый протокол v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ на уровне ОС, приватную подготовку и надёжные квитанции записи. Он не является RPC-прокси для браузера или приложения. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на стороне получателя в `OmnitronProject` принимают только аутентифицированные машинные учётные данные. `stopStack` и `resumeInstalledStack` координируют их от имени оператора. Узлы проверяют владение и допуск перед применением эффекта. Их сохранённые квитанции доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует проверяемые аддитивные миграции PostgreSQL с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегируя изолирование записывающей стороны и надёжное сохранение результата независимому локальному сервису `OmnitronPreservedDataOwner` на Unix-сокете у получателя (`serveMigrationDataOwner` из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с `OmnitronAlerts.markNotificationsRead` для синхронизации уведомлений о прочтении приватных входящих сообщений через Netron (`daemon.inbox_changed`). Изменения контейнеров в `OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы устаревшее действие не могло затронуть пересозданный контейнер. См. [Проверяемые аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель авторизации
- [Архитектура](./architecture.md) — где живут эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному методу здесь
- [Console](./console.md) — веб-приложение использует те же самые сервисы
