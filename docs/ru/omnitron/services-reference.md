---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном — имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификаторы сервисов и количество публичных методов для [проиндексированного исходного кода](../reference/api-index.mdx). То, какие вызовы может выполнять клиент, зависит от ролей, транспортных ограничений и включённых модулей. Локальный администратор и зарегистрированный узел (peer) используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Перепроверьте эту страницу из корня репозитория веб-сайта, заменив путь из примера
на путь к вашей отдельно полученной рабочей копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки работоспособности Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям (типовое) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение на уровне плоскости управления (статус); локальный администратор Unix (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие разрешения) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (чтение) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Чтение для viewer и изменение инвентаря для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Операторы (operator) просматривают графы и отправляют предложения комнат. Администраторы (admin) управляют активациями и доставками. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированное удостоверение сервиса и допуск передачи для зонда узла (peer probe) и квитанции. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Инвентарь для viewer, управление контейнерами для operator, ограниченные действия на хосте и шлюзе |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов логов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Инвентарь для viewer, операции с пакетами (bundle) для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированное удостоверение, подпись или доказательство, специфичное для церемонии. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Чтение и проверка для viewer, запуск/остановка для operator, управление регистрациями, локальной перезагрузкой шлюза и протоколом получателя машинных учётных данных для admin |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, логи, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты уровня хода (turn-scoped) и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Статистика ретранслятора с аутентификацией |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и уступка роли (step-down) администратора |

Плюс основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанный — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет защищённый ролями фасад метрик и импортирует сервис проверки работоспособности Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer / плоскости управления (включая `getStorageStatus`); `flush` для operator / плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 детальных методов требуют доступа на чтение к плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Выявленная открытая поверхность отображается как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат PascalCase `Omnitron<Subsystem>` без
суффикса версии. `Health@1.0.0` является исключением и не будет
переименовываться: этот идентификатор представляет собой собственную версионированную форму Netron, объявленную в
`@omnitron-dev/titan-health` для каждого приложения, импортирующего этот
модуль, поэтому Omnitron не может его изменить. Запрашивайте его с указанием
суффикса.

## Что перечисляет `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в журнал имеющиеся у него идентификаторы.
Этот список является **надмножеством** перечня на этой странице: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не означает, что это сервис демона, а его отсутствие
на этой странице не указывает на пропуск в документации.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI и веб-приложение под капотом делают именно это. Типизированные клиентские
интерфейсы публикуются из подпути `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); остальные сервисы можно запрашивать
без типизации через `queryInterface(serviceId)`.

## Сводка по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts`
и импортируемых оттуда типах `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и их доставка для заданных оператором порогов (метрика
превышает значение, приложение аварийно завершилось N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Определить новое правило |
| `updateRule({id, updates})` | Изменить правило |
| `deleteRule({id})` | Удалить правило |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts()` | Активные в данный момент, неразрешённые оповещения |
| `getSummary()` | Агрегированные счётчики (открытые / подтверждённые / разрешённые) |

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

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` помечены как `allowAnonymous` (учётными данными выступает идентификатор сессии или токен). Методы `getActiveSessions` и `changePassword` имеют аннотацию
`@Public({ auth: true })` — их может вызвать любой аутентифицированный клиент для работы со
своей собственной учётной записью (не требуют роли `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовая резервная копия одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Сохранить `storage-objects` (с явным бакетом) или `tor-keys` одного стека |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Получить текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Незавершённые квитанции резервного копирования и восстановления, включая проверенные резервные копии с неизвестным исходом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не повторяет эффект операции |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новую резервную копию с сохранением неизвестного исхода и ограничения на восстановление; доступно начиная с 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роли
`viewer`; любая операция изменения требует роли `admin`.

Идентификатор операции обозначает одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте последнюю квитанцию
перед отменой или сверкой: при изменившейся ревизии запрос будет отклонён. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые в ходе восстановления. Сверка наблюдает за
зафиксированным ресурсом выполнения; она не может сделать вывод об успехе по отсутствию процесса или
повторно воспроизвести неподтверждённую операцию. Административная проверка фиксирует аутентифицированного субъекта
и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. Подробнее о допуске в онлайн/офлайн-режиме
и требовании совместимой среды выполнения см. в разделе
[проверка резервных копий с неизвестным исходом](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций по отдельным приложениям.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релиза или стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron в Docker и по SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Сканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь на
обновления интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Сбросить подписку, принадлежащую вызывающему подключению |
| `getStats()` | Количество подписчиков |

Все три метода допускают наблюдателей. Публикация выполняется внутри демона.

Типизированные константы каналов и полезные нагрузки событий экспортируются из
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Межузловые операции с парком узлов: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Информация об одном узле |
| `getSummary()` | Сводное состояние и количество |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить или понизить роль узла |
| `drainNode({nodeId})` | Перенести рабочие нагрузки с узла |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
операции изменения (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
роль `operator`. Планировщик фиксирует локальную активность в привязке к собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняют проверки HTTP / TCP / БД по запросу.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Реестр развёрнутой инфраструктуры, управление контейнерами и хостовый ingress.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Получить последние строки логов одного контейнера |
| `startContainer({container})` | Запустить управляемый контейнер |
| `stopContainer({container})` | Остановить управляемый контейнер |
| `removeContainer({container})` | Удалить управляемый контейнер |
| `reviewStack` | Проверить существующую инфраструктуру стека на возможность сохранения без согласования |
| `provisionStack` / `inspectHostServices` | Согласовать или проверить инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опрашивать выбранные юниты хоста без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверить и выбрать проверенный модуль Lua на сохранённом шлюзе при остановке получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное и наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверками поколений |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |

Наблюдатели могут читать реестр и логи. Для запуска, остановки и удаления контейнеров
требуются права оператора или администратора. Параметры подключения, развёртывание инфраструктуры,
инспекция хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным
машинам. Настройка ingress, откат перехвата и восстановление требуют роль `admin`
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
| `restartDeployment({name, namespace?})` | Скользящий перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Вызывается через `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковая выдача логов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация логов |
| `getLogStats()` | Статистика размера и ротации логов по приложениям |
| `getIngestionStats()` | Общее количество принятых/отброшенных записей и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей, начиная со старых (по умолчанию 100) |

`omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
полнотекстовый фильтр называется `search`, а не `grep`, а `streamLogs` работает
как опрос — он возвращает страницу записей вплоть до текущего момента и не
держит подписку открытой.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes`, чтобы проверить зарегистрированную машину, просмотреть историю её состояния или управлять установленным ПО. Порядок операций описан в разделе [Доставка и восстановление в Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Восстановление истории (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учения по доставке оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемый выкат бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы доступности (uptime-bar), который веб-приложение использует
для отрисовки зелёных, жёлтых и красных индикаторов доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Перед вступлением изменений в силу необходимо зафиксировать аудиторское намерение.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определить пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его ID и историю запусков |
| `getPipeline({id})` | Прочитать один пайплайн, его ревизию и возможность условного обновления |
| `listPipelines()` | Список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при допуске. |
| `deletePipeline({id})` | Удалить пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Взять в работу проверенный запрос однократно или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить с проверенной контрольной точки, сохраняя выполненную работу и блокируя неопределённые побочные эффекты |
| `reconcileRun({runId})` | Проверить удалённые квитанции запуска без диспетчеризации, сохраняя сходимость цели или неизвестный исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт стабильного ID запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным по объёму выводом и диагностикой по каждому шагу |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; не включают вывод шагов и параметры |

Сведения об ограничениях выполнения, проверке ревизий, отмене и восстановлении после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг с `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Верифицированный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [шаги с закреплённым релизом](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Метод `refreshTopologyMetadata({ project, stack? })` доступен только администраторам (`admin`): он собирает декларации начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Он возвращает `refreshed` и список сбоев по каждому приложению (`failures`), сохраняя предыдущие метаданные при ошибке. Методы с ролью `viewer` — `getTopology` и `getTopologyWorkspace` — сообщают источник декларации, время сбора и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие деклараций](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явная операция для роли `viewer`. Она сравнивает сохранённые хеши архивов и размеры в байтах с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её аналог на узле — `OmnitronDaemon.inspectInstalledArtifacts({ names })` — принимает канонические ключи инвентаря владельца и допускает как пользователей с правами чтения, так и аутентифицированные сервисные идентификаторы кластера. Обе операции доступны только для чтения, ограничены по ресурсам и исключены из опроса состояния. См. [подтверждения релизов](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операция для роли `viewer`. Она возвращает проверки предварительных условий с временны́ми метками, планируемые изменения и явное указание непроверенного покрытия без выделения ресурсов и импорта кода начальной загрузки приложений. Имена импортированной конфигурации разрешаются в ту же область среды выполнения, что и при запуске; в отчёте сохраняются публичные имена проекта и стека. Одновременные читатели разделяют выполняемую в данный момент проверку. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и квитанции жизненного цикла по каждому узлу.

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
| Остановка и возобновление на принимающем узле | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача на принимающем узле | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Метод `reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` доступен только администраторам. Без параметра `review` он формирует предварительный просмотр перезагрузки шлюза из локального рабочего дерева для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированной копии репозитория и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача возвращённого 64-символьного дайджеста SHA-256 в `review` применяет именно этот переход и записывает событие аудита `project.infrastructure.reload-gateway` без сохранения локальных путей, содержимого файлов или наблюдений воркера.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только администраторам) координируют проверенное восстановление после отклонённой прямой загрузки шлюза. `reviewGatewayPreparation` под арендой хоста проверяет оба установленных дерева приложений, прямой селектор, обслуживаемое поколение и свидетельства отказа, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет одну повторную попытку только для статики без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочего пространства. Базовое имя каталога не считается запросом на переименование. Остановите запущенные или запускаемые стеки перед переносом проекта в другой каталог релиза. Конфигурация будет перезагружена из нового пути при следующем запуске. Если путь отклонён, регистрация остаётся неизменной. Используйте для обновлений неизменяемый каталог релиза; иначе изменяемая символическая ссылка `current` может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; операции CRUD для проектов (`addProject`, `updateProject`, `removeProject`) и стеков (`createStack`, `deleteStack`) — `admin`. Изменения целевого состояния (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют роль `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочего пространства](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий логический режим. Если значение не указано или равно `false`, контейнеры стека удаляются после остановки приложений; при `true` они и владение ими сохраняются. Строки, числа и `null` недопустимы. Этот режим входит в состав дайджеста проверки, плана узла и подписанного разрешения кластера; его переключение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим через перезагрузки страницы и бэкенда. Режим сохранения оставляет выбор релиза, но отключает автоматический запуск приложений, как и при полной остановке. Он не добавляет путь выполнения только для администратора и не даёт роли `viewer` прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операции с зашифрованными секретами.

| Метод | Действие |
| ------ | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (взаимодействие сервис-сервис, используется в кластерном режиме).

| Метод | Действие |
| ------ | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Получить ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь маркированный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать подтверждающие данные воркера по исходному тикету. Оба метода учения требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, которые вызывающая сторона надёжно сохранила |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; доступно для `admin` или сервисного идентификатора |
| `acknowledgeReconciliation({proofs})` | Закрыть сохранённые подтверждающие данные по доказательствам из базы данных, привязанным к полезной нагрузке (только сервисный идентификатор) |

Методы `drainBuffer` и `readUnverifiedMetrics` доступны администраторам и аутентифицированным машинам. Только `service_role` может подтвердить выгруженный пакет или закрыть исторические подтверждающие данные. Администраторы проверяют и восстанавливают записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется только проверка; для восстановления передайте `restore: true`. Контроллер привязывает каждый пакет к его аутентифицированному подключению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Продакшен-репликация использует аутентифицированное mesh-соединение мастера для получения пакетов `drainBuffer` от каждого подчинённого узла. Мастер принимает пакет до вызова `ackDrained`; ожидающие записи остаются доступными для повторной попытки до тех пор, пока не будут подтверждены. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи регистрируются в журнале как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узла и журналы mesh-сети. Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентарь хоста.

| Метод | Действие |
| ------ | -------- |
| `getSnapshot({ fresh? }?)` | ЦП, память, точки монтирования, внешние интерфейсы, контейнеры хоста и запущенный демон. При запросе свежего снимка операция ожидает завершения одного общего сбора, если кэшированный снимок устарел. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` возвращает статистику ретрансляции авторизованным читателям и машинным узлам на мастере. Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик. Контроллер подтверждает зафиксированные данные. См. [подтверждения репликации](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии. Включённый в кластер контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Действие |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, актуальность аренды, наблюдаемый лидер и число узлов |
| `stepDown()` | Локально сложить полномочия и освободить эпоху этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Все операции чтения требуют роль `viewer`/`operator`/`admin` или сервисный идентификатор плоскости управления. Сложение полномочий требует прав администратора. Прежние анонимные методы голосования и пульса (heartbeat) удалены. Наблюдение аренды не является барьером (fence) для удалённых эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запросы распределённых трассировок.

| Метод | Действие |
| ------ | -------- |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить несколько спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / длительности / статусу / интервалу времени |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Сводка по ролям авторизации {#auth-role-recap}

| Роль | Участники | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Инспекция только для чтения |
| `operator` | `operator`, `admin` | Жизненный цикл и масштабирование |
| `admin` | только `admin` | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| анонимный | любой пользователь с доступом к сокету | `ping` и публичные конечные точки входа/сессии |

Методы одного и того же сервиса могут требовать разные роли:
- `OmnitronAuth.signIn` доступен анонимно; `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего (`@Public({ auth: true })`) и работает с собственной идентификацией вызывающего — без ограничения только для `admin`.
- `OmnitronProject.listProjects` требует роль `viewer`; `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack` — `admin`.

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

Тот же код работает и с удалённым демоном — достаточно заменить URL
(`tcp://server:9700`).

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Если запечатанный артефакт начальной загрузки должен принимать запросы со смещением порта и при этом откладывать фоновые задачи с побочными эффектами до явной проверки, экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция отфильтровывает модули, предназначенные только для фоновой работы (без портов прослушивания или открытой топологии), применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и обычные владельцы процессов не могли случайно запустить отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих методов через публичную плоскость TCP без RBAC.** Методы операторского уровня изменяют состояние приложения — открывайте к ним доступ только при наличии надлежащей аутентификации и авторизации.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из резервной копии) могут выполняться несколько минут — вместо длительного удержания RPC-соединения используйте паттерн «запустил и забыл» (запустите выполнение и опрашивайте статус).
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своей исходящей очереди. Отслеживайте доставку через зарегистрированный узел и его квитанции о сохранении.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм взаимодействия между демонами. Его структура может меняться между релизами без предварительного уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests`, чтобы просмотреть выборку тестов для запрашиваемой ревизии проекта перед запуском сборки. Выполнение сборки и состояние артефактов отделены от истории развёртываний. Подробнее о рабочем процессе см. в разделе [Релизы и проверка](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам. Проверяйте доступность перед тем, как интерпретировать пустой результат как доказательство того, что никаких операций не выполнялось. Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления и каковы были их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробнее о транзакциях, аудите и отзыве сессий см. в разделе [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении, проверке хоста и ограниченном двоичном вводе-выводе см. в разделе [Рабочая область SSH](./terminal.md). Оба сервиса регистрируются на мастере и не являются API для управления пользователями приложения.


## Сервисы файловой рабочей области {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активная пользовательская сессия / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — это административный API, доступный только на мастере: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. При каждом вызове повторно проверяются полномочия пользователя; операции изменения и чтения содержимого требуют указания цели для аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол v1 только от аутентифицированных сервисных пиров плоскости управления. Он реализует доступ на уровне ОС, приватную промежуточную область и надёжные квитанции о записи. Это не RPC-прокси для браузера или приложения. См. [Файловая рабочая область](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на стороне получателя в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их выполнение от имени оператора.
Узлы проверяют владение и допуск перед применением изменений. Их надёжные квитанции доступны контроллеру после прерывания транспортного соединения.

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель аутентификации
- [Архитектура](./architecture.md) — где размещены эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из описанных здесь методов
- [Console](./console.md) — веб-приложение использует те же сервисы
