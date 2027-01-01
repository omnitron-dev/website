---
sidebar_position: 4
id: "ru/frontend/netron/transports"
slug: "/ru/docs/frontend/netron/transports"
title: "Транспорты"
description: "Выберите транспорт Netron, ограничьте время жизни вызова и отслеживайте восстановление соединения."
locale: "ru"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Транспорты {#transports}

Выберите транспорт, который сервис предоставляет по вызываемому вами URL. Шлюз
может обслуживать HTTP RPC по одному пути, а повышение соединения до WebSocket — по другому.

| Клиент | Назначение | Выбор транспорта |
| --- | --- | --- |
| `createClient` / `NetronClient` | Независимый от фреймворка RPC к одному бэкенду | `http` по умолчанию или явно заданный `websocket` |
| `HttpClient` | HTTP RPC с аутентификацией или пользовательским middleware | HTTP |
| `WebSocketClient` | Бинарный RPC, инициируемые сервером задачи и события переподключения | WebSocket |
| `createMultiBackendClient` | Несколько бэкендов с отдельными эндпоинтами и политиками | Настройка `http` или `websocket` для каждого бэкенда |
| `NetronReactClient` | Запросы, мутации и подписки на события в React | `http`, `websocket` или специфичный для React режим `auto` |

## HTTP {#http}

Укажите абсолютный базовый URL. Браузерный клиент добавляет `/netron/invoke` и
отправляет JSON POST-запрос. Вызов `connect()` для HTTP инициализирует клиент локально. Чтобы
проверить доступность сервиса, вызовите разрешённое чтение или его пробу готовности (readiness probe).

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Время жизни вызова и повторная отправка {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` — это локальное состояние управления, которое никогда не включается в сетевую полезную нагрузку. При отмене
промис отклоняется с причиной `signal.reason`. Крайний срок вызова начинает отсчитываться **до
middleware `PRE_REQUEST`** (middleware может ужесточить `ctx.request.timeout`, но
не может перезапустить или продлить таймер) и охватывает `PRE_REQUEST`, обнаружение через
WebSocket, попытки транспорта, задержку повторных попыток (backoff), декодирование тела ответа и
middleware `POST_RESPONSE`. Ответ, заголовки которого прибыли до истечения крайнего срока,
всё равно может завершиться по таймауту во время чтения тела. Вызов `disconnect()` у
`HttpClient` либо закрытие/отключение `WebSocketClient` прерывает все активные и
стоящие в очереди вызовы, поэтому они никогда не возобновятся через заменённое соединение.
Отмена и истечение крайнего срока не запускают сетевой повтор или обновление аутентификации.
Прерывание на стороне вызывающего клиента не откатывает операцию, уже принятую сервером.

Для сетевых повторов требуются **оба** параметра: `http.retry: true` на клиенте и
`idempotent: true` в вызове. Второй параметр — это утверждение вызывающей стороны об операции,
а не ключ идемпотентности или серверная гарантия дедупликации. Не устанавливайте его для
операции записи только потому, что разорванное соединение не вернуло ответ. Если операцию записи
необходимо повторять, используйте доменный идентификатор операции с серверной семантикой повторного воспроизведения.
Прямой HTTP-клиент не выводит это свойство из имени метода.

Для фиксированного RPC-эндпоинта используйте `http.redirect` в `createClient` или передайте
`redirect: 'error'` напрямую в `HttpClient`.
В этом случае Fetch отклонит перенаправление до повторной отправки запроса на другой адрес.
Это защищает тела публикаций и пользовательские заголовки с учётными данными. При работе с несколькими
бэкендами задавайте `http.redirect` на том бэкенде, которому нужна эта политика. Если опцию
не указывать, сохраняется поведение Fetch по умолчанию при перенаправлениях.

Хуки запросов сервиса пробрасывают сигнал отмены запроса. Размонтирование компонента не
отменяет мутацию автоматически: её результат на сервере может быть уже зафиксирован.

### Сетевой формат HTTP {#http-wire-format}

Прямой браузерный транспорт отправляет JSON методом POST на `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Успешный ответ содержит тот же `id`, `success: true` и `data`.
Неудачный вызов содержит `success: false` и структурированную ошибку `error`. Titan
или вышестоящий шлюз также могут отклонить запрос ещё до допуска в RPC с помощью
нескоррелированного HTTP-отказа `429`/`503` (`{ success: false, error: { code, message, details? } }`
без `id`/`data`/`result` или плоского `error: true` от Titan без
`id`/`success`/`data`/`result`), сохраняя `Retry-After` в
`HttpRefusalError.retryAfterMs`. Несовпадающий ID, смешанная или некорректная обёртка либо
HTTP-ошибка, содержащая успешный RPC-ответ, отклоняются с `InvalidResponseError`.
Полезным нагрузкам приложения по-прежнему требуются собственные runtime-схемы; тип возвращаемого значения
TypeScript не может проверить байты, полученные по сети.

## WebSocket {#websocket}

Используйте URL бинарного WebSocket-обработчика Netron. Дождитесь выполнения `connect()` перед
отправкой вызовов — этот метод ожидает завершения рукопожатия Netron. Используйте прямой клиент для
отслеживания событий соединения, обнаружения сервисов или обработчиков задач, инициируемых сервером.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

Обнаружение сервисов определяет сетевой идентификатор определения сервиса (wire definition ID) на подключённом
сервере. Оно включается явно — активируйте его только для доверенного эндпоинта. В качестве альтернативы
передайте известную карту `serviceDefinitions`. Регистрируйте именованную задачу, инициируемую сервером,
с помощью `socket.onTask(name, handler)`, когда этого требует контракт сервиса.
`discoverServices()` объединяет параллельные запросы на поиск с автоматическим обнаружением при `invoke()`,
тогда как `clearDiscoveredDefinitions()` и переподключения завершают ожидающие запросы поиска
(запоздавшие ответы отклоняются с `ConnectionError`). Если вызов сталкивается с
ошибкой устаревшего определения, `WebSocketClient` очищает кэшированный `defId` и
автоматически выполняет повторное обнаружение и повтор вызова в рамках того же обращения **только при `options.idempotent === true`**;
неидемпотентные вызовы инвалидируют кэшированное определение и пробрасывают ошибку дальше.

`isConnected()` становится `true`, а событие `'connect'` генерируется только после завершения рукопожатия
Netron. Обработчики сокета строго привязаны к текущему экземпляру сокета,
поэтому колбэки или ответы на задачи от устаревшего или закрытого сокета игнорируются.

Для одноранговых WebSocket-соединений `WebSocketPeer.connect()` по умолчанию включает
`netronHandshake: true` (охватывая текстовое или небольшое бинарное UTF-8-приветствие
`{ type: 'id' }` / `{ type: 'client-id' }` в пределах `connectTimeout`;
низкоуровневый `WebSocketConnection` по умолчанию задаёт `netronHandshake: false`, закрывает любой
сокет в состоянии `CLOSING` перед переподключением и сопоставляет keep-alive-ответы pong строго по
`keepAlivePingId`). `WebSocketPeer` отправляет `set`, `get`, `call`,
`query_interface` и `invalidate_cache` в позиционном массивном сетевом формате
Titan, делегирует задачи `subscribe`/`unsubscribe`/входящие `emit` общему
`RemoteSubscriptions` и очищает как кэши определений, так и записи/псевдонимы обнаружения сервисов
при вызове `invalidateDefinitionCache(pattern)` или отключении.

### Поведение при переподключении {#reconnect-behaviour}

Автоматическое переподключение включено по умолчанию. Базовый интервал повтора составляет 1000 мс,
а лимит попыток по умолчанию равен `Infinity`. Обычные повторы используют экспоненциальную
задержку со случайным разбросом (jitter), ограниченную 30 секундами при базовом интервале по умолчанию. Перезапуск сервера,
о котором сообщает код закрытия 1012, получает начальную задержку со случайным разбросом в 1–3 секунды.
Событие `reconnecting` передаёт фактическую задержку. Исчерпание конечного лимита
переводит состояние в `failed` и генерирует событие `reconnect-failed`. Явный вызов `disconnect()`
завершает цикл переподключений.

Закрытый сокет отклоняет свои ожидающие вызовы. Для прерванной операции записи
проверьте её зафиксированный результат перед повторной отправкой. Что касается событий, менеджер
подписок React повторно регистрирует подписанные имена после переподключения. События,
пропущенные за время сбоя, восстанавливайте с помощью курсора сервиса или нового снимка состояния (snapshot).

Классы прямых клиентов также можно импортировать по отдельности из
`@omnitron-dev/netron-browser/client/http` и
`@omnitron-dev/netron-browser/client/websocket`.

### Выбор лидера WebSocket между вкладками {#multi-tab-leader-election}

Чтобы поддерживать одно общее WebSocket-соединение на профиль браузера между несколькими открытыми вкладками, используйте
`createLeaderElection` из `@omnitron-dev/netron-browser` (на базе
`createWebLocksAdapter` и `createBroadcastChannelAdapter` либо внедряемых в тестах адаптеров
`ILeaderLock` / `ILeaderChannel`; выбрасывает
`LeaderElectionUnavailableError`, если отсутствуют и Web Locks, и BroadcastChannel,
если только вы явно не выберете `fallback: 'single-tab'`, который работает в режиме
`mode: 'single-tab'` с локальной самодоставкой через микрозадачи):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Дескриптор предоставляет `mode` (`'coordinated' | 'single-tab'`) и `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), используя отдельный канал управления пульсом (heartbeat),
чтобы проверка активности никогда не перехватывала владение Web Lock. При событии `pagehide` или
заморозке документа (`freeze`) вкладка освобождает свой Web Lock (прерывая любой стоящий в очереди вызов
`ILeaderLock.acquire(..., signal)`), приостанавливает `broadcast` и доставку сообщений на время скрытия
или заморозки и возвращается при `pageshow`/`resume`. Когда вкладка-лидер закрывается или
вызывает `dispose()`, браузер освобождает Web Lock и автоматически повышает следующую
ожидающую вкладку.

## Выбор транспорта в React {#react-transport-selection}

Используйте `transport: 'http'` для API, работающего только по HTTP, включая React-приложения
за HTTP-шлюзом. Используйте `'websocket'` для сервиса, работающего только по WebSocket.

`NetronReactClient` по умолчанию использует режим `'auto'`. При отсутствии браузерного `window` он выбирает
HTTP. В браузере он сначала открывает WebSocket, ожидает завершения рукопожатия, а затем
инициализирует HTTP с тем же настроенным URL. Вызовы отдают предпочтение подключённому
WebSocket и могут использовать инициализированный HTTP-клиент, пока сокет недоступен.
Если начальное подключение по WebSocket завершается ошибкой, `connect()` отклоняется ещё до
инициализации HTTP. Для этого режима передайте абсолютный базовый HTTP(S) URL, обслуживающий
как повышение до WebSocket, так и путь HTTP RPC. Для раздельных эндпоинтов
настраивайте каждый бэкенд явно.

## Состояние соединения и метрики {#connection-state-and-metrics}

Прямые браузерные клиенты предоставляют методы `getState()` и `getMetrics()`.
Возможные состояния соединения: `disconnected`, `connecting`, `connected`,
`reconnecting` и `failed`. React-компонент внутри `NetronProvider`
может считывать `state`, `error` и `reconnect` из `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Эти счётчики относятся к данному клиенту. Поле `avgLatency` необязательно и измеряется
в миллисекундах. Используйте кэш запросов или [текучий HTTP-интерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
когда отдельным операциям чтения требуются кэширование или дедупликация.

## Смотрите также {#see-also}

- [HTTP- и WebSocket-клиенты](./browser.md)
- [Аутентификация и транспорт на основе cookie](./auth.md)
- [Подписки в React](./react.md)
- [Маршрутизация между несколькими бэкендами](./multi-backend.md)
