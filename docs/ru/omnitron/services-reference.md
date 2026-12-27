---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном — имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификатор сервиса и количество публичных методов для [проиндексированного исходного кода](../reference/api-index.mdx). То, какие вызовы может выполнять клиент, определяется ролями, ограничениями транспорта и включёнными модулями. Локальный администратор и зарегистрированный узел используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Проверьте эту страницу повторно из корня репозитория веб-сайта, заменив путь
из примера на путь к вашей отдельно полученной рабочей копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки работоспособности Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям (типовое) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение плоскости управления (статус); локальный администратор через Unix-сокет (управляющий адрес и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие разрешения) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (чтение) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанное (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Чтение для viewer и изменение инвентаря для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Операторы выполняют предпросмотр графов и отправляют предложения в комнату. Администраторы управляют активациями и доставками. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентичность сервиса и допуск передачи для проверки пиром и квитанции. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Инвентарь для viewer, управление контейнерами для operator, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Инвентарь для viewer, операции с пакетами для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированную идентичность, подпись или специфичное для церемонии подтверждение. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Чтение и ревью для viewer, запуск/остановка для operator, управление регистрациями для administrator, машинные учётные данные выполняют протокол получателя |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, тестовый предпросмотр, журналы, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия оператора в комнате, инструменты уровня хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Статистика ретранслятора с аутентификацией |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и уступка лидерства администратором |

Плюс базовый супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанное — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой защищённый ролями фасад метрик и импортирует сервис проверки работоспособности Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer/плоскости управления (включая `getStorageStatus`); `flush` для operator/плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 детальных методов требуют доступа на чтение плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон предоставляет неаутентифицированному подключению. Наблюдаемая открытая поверхность отображается в отчёте как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов имеют форму `Omnitron<Subsystem>` в стиле PascalCase без
суффикса версии. `Health@1.0.0` является исключением, и переименовывать его
не планируется: это собственный версионированный формат идентификатора в Netron, объявленный в
`@omnitron-dev/titan-health` для каждого приложения, которое импортирует этот
модуль, поэтому omnitron не вправе его менять. Запрашивайте его
с обязательным указанием суффикса.

## Что перечисляет `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается с ошибкой, демон записывает в журнал имеющиеся у него идентификаторы.
Этот список представляет собой **надмножество** сервисов с этой страницы: управляемые приложения регистрируют
свои собственные сервисы в том же реестре Netron. Приложение может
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

CLI и веб-приложение делают под капотом именно это. Типизированные клиентские
интерфейсы публикуются из подпути `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); остальные сервисы можно запрашивать
без типизации через `queryInterface(serviceId)`.

## Сводка по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в файлах `src/services/<name>.rpc-service.ts`
и в типах из `src/shared/dto/`, которые они импортируют.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для заданных оператором пороговых значений (метрика
превысила порог, приложение аварийно завершилось N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Определить новое правило |
| `updateRule({id, updates})` | Частично обновить правило |
| `deleteRule({id})` | Удалить правило |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts()` | Активные в данный момент, неразрешённые оповещения |
| `getSummary()` | Агрегированные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Вывести список собственных активных сессий вызывающего клиента |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` все помечены как `allowAnonymous` (учётными данными служит идентификатор сессии / токен).
Методы `getActiveSessions` и `changePassword` имеют
`@Public({ auth: true })` — доступны любому аутентифицированному вызывающему клиенту и работают с
его собственной идентичностью (не ограничены ролью admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование по расписанию.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Сохранить `storage-objects` (с явным указанием бакета) или `tor-keys` одного стека |
| `createAllBackups(...)` | Выполнить резервное копирование каждой зарегистрированной базы данных |
| `createFullBackup(...)` | Полное резервное копирование, включая состояние вне баз данных |
| `listBackups({database?})` | Вывести список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, итоги расписаний, следующие запуски и охват стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие квитанции резервного копирования и восстановления, включая рассмотренные резервные копии с неизвестным исходом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если её нет |
| `cancelOperation({id, revision})` | Запросить отмену именно указанной рассмотренной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не воспроизводит эффект повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новую резервную копию, сохраняя неизвестный исход и ограничение на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) проверяют роль
`viewer`; любое изменение требует роль `admin`.

Идентификатор операции определяет одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте последнюю квитанцию
перед отменой или сверкой: изменённая ревизия будет отклонена. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые в ходе восстановления. Сверка изучает
записанный ресурс выполнения; она не может вывести факт успеха из отсутствующего процесса или
повторно воспроизвести неподтверждённую операцию. Административное рассмотрение фиксирует аутентифицированного субъекта
и точную ревизию; оно не сертифицирует архив и не останавливает исполнитель. См.
[рассмотрение резервных копий с неизвестным исходом](./cli.md#backup-unknown-review) для правил допуска в режиме online/offline
и требования совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для совместимости к устаревшим записям операций по отдельным приложениям.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отказ: используйте рабочий процесс развёртывания релиза или стека |
| `rollback({app, deployedBy?})` | Отказ до внесения каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение управляемых Omnitron целей в Docker и по SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканирование локального Docker |
| `discoverNodes({hosts})` | SSH-сканирование указанных хостов |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь на
обновления интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Регистрация подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Сброс подписки, принадлежащей вызывающему подключению |
| `getStats()` | Количество подписчиков |

Все три метода доступны наблюдателям. Публикация является внутренней для демона.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Межузловые операции с парком: регистрация узлов, вывод нагрузок (drain), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Инспекция одного узла |
| `getSummary()` | Сводное состояние / счётчики |
| `registerNode(registration)` | Добавление узла в парк |
| `removeNode({nodeId})` | Удаление |
| `setRole({nodeId, role})` | Повышение / понижение роли узла |
| `drainNode({nodeId})` | Снятие рабочих нагрузок с узла |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
изменяющие операции (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
`operator`. Планировщик фиксирует локальную активность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняют HTTP / TCP / DB-проверки по запросу.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверка одного приложения |
| `checkApps()` | Проверка всех приложений |
| `checkInfrastructure()` | Проверка Postgres / Redis и др. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентаризация развёрнутой инфраструктуры, управление контейнерами и входящий трафик (ingress) во владении хоста.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённый хост / порт / учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Последние строки журнала одного контейнера |
| `startContainer({container})` | Запуск управляемого контейнера |
| `stopContainer({container})` | Остановка управляемого контейнера |
| `removeContainer({container})` | Удаление управляемого контейнера |
| `reviewStack` | Инспекция существующей инфраструктуры стека для сохранения без согласования (reconcile) |
| `provisionStack` / `inspectHostServices` | Согласование или инспекция инфраструктуры на исполняющем хосте |
| `observeHostStartup` | Опрос выбранных юнитов хоста без чтения командных строк, журналов или учётных данных |
| `selectGatewayModule` | Проверка и выбор проверенного Lua-модуля на сохранённом шлюзе в период остановки получателя |
| `configureHostIngress` / `getHostIngress` | Настройка владения ingress или чтение настроенного / наблюдаемого состояния |
| `checkHostIngress` / `validateHostIngress` | Инспекция предлагаемого изменения и валидация входных данных публикации |
| `applyHostIngress` / `removeHostIngress` | Публикация или удаление ingress владельца с проверками поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановление владельца или откат перехвата с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановление прерванной публикации ingress |

Наблюдатели могут читать инвентаризацию и журналы. Запуск, остановка и удаление контейнеров
требуют роли оператора или администратора. Данные подключения, развёртывание инфраструктуры,
инспекция хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным
машинам. Настройка ingress, откат перехвата и восстановление требуют роли `admin`
или `service_role`. Сервисные учётные данные открывают доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удаление пода |
| `getPodLogs({name, namespace?, tail?})` | Последние строки журнала |
| `listDeployments({namespace?})` | Список развёртываний (deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Масштабирование |
| `restartDeployment({name, namespace?})` | Постепенный перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнение команды в поде |

Управляется через `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запросы к журналам и потоковая выдача.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация журналов |
| `getLogStats()` | Размер журналов и статистика ротации по каждому приложению |
| `getIngestionStats()` | Суммарные показатели принятых / отброшенных записей и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей, начиная с самых старых (по умолчанию 100) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
полнотекстовым фильтром является `search`, а не `grep`, и `streamLogs` работает в режиме
опроса — он возвращает страницу, заканчивающуюся текущим моментом, а не удерживает
открытую подписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, изучения истории её состояния или управления её программным обеспечением. Порядок операций описан в разделе [Доставка и восстановление на Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Историческое восстановление (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемый выкат бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы доступности (uptime-bar), который веб-приложение использует для отрисовки
зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый контракт надёжного выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Изменяющие операции должны зафиксировать намерение в аудите до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определить конвейер |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его ID и историю запусков |
| `getPipeline({id})` | Прочитать один конвейер, его ревизию и возможность условного обновления |
| `listPipelines()` | Список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при приёме (admission). |
| `deletePipeline({id})` | Удалить конвейер |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Однократно принять в работу проверенный запрос или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить с проверенной контрольной точки, сохраняя выполненную работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить квитанции удалённого запуска без отправки, сохраняя сходимость цели или неизвестный исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт со стабильным run-ID |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным выводом по шагам и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключают вывод шагов и параметры |

См. [Автоматизация Xec](./automation.md) для сведений об ограничениях выполнения, проверке ревизий, отмене и восстановлении после сбоев. Шаг `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и относительную к пакету скомпилированную точку входа. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [закреплённые шаги релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администратору (`admin`): он собирает декларации начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Он возвращает `refreshed` и сведения об ошибках по каждому приложению (`failures`), сохраняя предыдущие метаданные при сбое. Операции чтения для наблюдателя (`viewer`) — `getTopology` и `getTopologyWorkspace` — сообщают источник деклараций, время захвата и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие деклараций](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явная операция для наблюдателя (`viewer`). Она сравнивает хэши и размеры в байтах сохранённых архивов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её узел-аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаря владельца и допускает читателей-людей, а также аутентифицированные сервисные идентификаторы кластера. Обе операции работают только на чтение, ограничены по ресурсам и не выполняются при опросе статуса. См. [свидетельства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операция для наблюдателя (`viewer`). Она возвращает проверки предварительных условий с временными метками, планируемые изменения и явное указание непроверенного покрытия без выделения ресурсов и импорта начальных загрузок приложений. Импортированные имена конфигураций разрешаются в ту же область выполнения, что и Start; отчёт сохраняет публичные имена проекта и стека. Параллельные читатели используют одну выполняющуюся инспекцию. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и поузловые квитанции жизненного цикла.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения и топология проекта | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевая рабочая область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача управления на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочей области. Базовое имя каталога не является запросом на переименование. Остановите запущенные или запускающиеся стеки перед перемещением проекта в другой каталог релиза. Конфигурация перезагружается по новому пути при следующем запуске. При отклонении пути регистрация остаётся неизменной. Используйте для обновлений неизменяемый каталог релиза; в противном случае изменяемая символическая ссылка `current` может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; операции CRUD над проектами (`addProject`, `updateProject`, `removeProject`) и CRUD над стеками (`createStack`, `deleteStack`) — `admin`. Изменения целевого состояния (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют роль `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий логический режим. Если параметр опущен или равен `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет их и их владение. Строки, числа и `null` недопустимы. Этот режим входит в дайджест проверки, план узла и подписанное разрешение кластера; его переключение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим между перезагрузками страницы и бэкенда. Сохранение инфраструктуры оставляет выбранный релиз, но отключает автоматический запуск приложений, как и при полной остановке. Оно не добавляет путь выполнения только для администратора и не даёт наблюдателю права на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD для зашифрованных секретов.

| Метод | Действие |
| ----- | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Перечислить ключи (значения скрыты) |

Всегда требует роль `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (сервис-к-сервису, используется в кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Получить ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь на воркере помеченный тестовый инцидент для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера для исходного тикета. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, которые вызывающая сторона надёжно приняла |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; администратор или сервисный идентификатор |
| `acknowledgeReconciliation({proofs})` | Зачесть сохранённые свидетельства по привязанным к полезной нагрузке доказательствам базы данных (только сервисный идентификатор) |

Методы `drainBuffer` и `readUnverifiedMetrics` принимают администраторов и аутентифицированные машины. Подтверждать вычитанный пакет или зачитывать исторические свидетельства может только `service_role`. Администраторы инспектируют и исправляют записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется инспекция. Передайте `restore: true` для восстановления. Контроллер привязывает каждый пакет к своему аутентифицированному соединению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Продуктивная репликация использует аутентифицированное mesh-соединение мастера для получения пакетов `drainBuffer` от каждого слейва. Мастер принимает и записывает пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи фиксируются в журнале как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узла и журналы mesh-сети. Недоступное показание означает «неизвестно», а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентарь хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh? }?)` | ЦП, память, точки монтирования, внешние интерфейсы, контейнеры хоста и запущенный демон. При запросе свежего снимка выполняется ожидание одного общего сбора данных, если кэшированный снимок устарел. |

Веб-приложение использует это для карточки сведений о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` возвращает статистику ретрансляции авторизованным читателям и машинным пирам на мастере. Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик. Контроллер подтверждает зафиксированные данные. См. [свидетельства репликации](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии. Включённый в кластер контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Действие |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, свежесть аренды, наблюдаемый лидер и число пиров |
| `stepDown()` | Понизить статус локально и освободить эпоху этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую свежую аренду |

Все операции чтения требуют роль `viewer`/`operator`/`admin` или сервисный идентификатор плоскости управления. Сложение полномочий требует администратора. Прежние анонимные методы голосования и heartbeat были удалены. Наблюдение аренды не является барьером для удалённых эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запрос распределённых трассировок.

| Метод | Действие |
| ----- | -------- |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить несколько |
| `getTrace({traceId})` | Одна трассировка |
| `queryTraces(filter)` | Фильтрация по сервису / длительности / статусу / диапазону времени |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Краткая сводка по ролям авторизации {#auth-role-recap}

| Роль | Участники | Типичные возможности |
| ---- | --------- | -------------------- |
| `viewer` | `viewer`, `operator`, `admin` | Инспекция только для чтения |
| `operator` | `operator`, `admin` | Жизненный цикл + масштабирование |
| `admin` | только `admin` | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| анонимный | любой, у кого есть доступ к сокету | `ping` и публичные конечные точки входа и сессий |

Методы одного и того же сервиса могут различаться по ролям:
- `OmnitronAuth.signIn` является анонимным; `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего (`@Public({ auth: true })`), работая с собственным идентификатором вызывающего — и не ограничен только ролью `admin`.
- `OmnitronProject.listProjects` требует `viewer`; `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack` — `admin`.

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

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих методов по публичной плоскости TCP без RBAC.** Методы уровня оператора изменяют состояние приложений — открывайте к ним доступ только за надлежащей авторизацией.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из резервной копии) могут выполняться минутами — предпочитайте асинхронные шаблоны «запустить и забыть» (запустить выполнение и опрашивать статус) вместо долго удерживаемого RPC-вызова.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своём исходящем буфере. Отслеживайте доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм взаимодействия между демонами. Его структура может меняться между релизами без уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests` для просмотра выборки тестов на
запрашиваемой ревизии проекта перед запуском сборки. Выполнение сборки и состояние артефактов отделены от истории
развёртываний. Описание рабочего процесса см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам.
Проверьте доступность, прежде чем интерпретировать пустой результат как доказательство того, что
операция не выполнялась. Журнал аудита фиксирует, кто запрашивал изменения плоскости управления
и их результаты.

## Администрирование консоли и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробнее о транзакциях, аудите и отзыве сессий см. в разделе [Доступ к консоли](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении, проверке узла и ограниченном бинарном вводе-выводе см. в разделе [Рабочее пространство SSH](./terminal.md). Оба сервиса регистрируются на мастере; они не являются API управления пользователями приложений.


## Сервисы файлового рабочего пространства {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активная сессия пользователя / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная идентичность сервиса в mesh-сети |

`OmnitronFiles` — это административный API, доступный только на мастере: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; изменения и чтение содержимого требуют указания цели для аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ к ОС, приватную промежуточную область и надёжные квитанции записи. Это не RPC-прокси для браузера или приложений. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на стороне получателя в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют владение и допуск перед применением изменения. Их надёжные
квитанции доступны контроллеру после прерывания транспорта.

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель аутентификации
- [Архитектура](./architecture.md) — где размещаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из описанных здесь методов
- [Консоль](./console.md) — веб-приложение использует те же сервисы
