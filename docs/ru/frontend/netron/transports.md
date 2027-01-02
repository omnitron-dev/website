---
sidebar_position: 4
id: "ru/frontend/netron/transports"
slug: "/ru/docs/frontend/netron/transports"
title: "Транспорты"
description: "Выбор транспорта Netron, ограничение времени жизни вызова и наблюдение за восстановлением соединения."
locale: "ru"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Транспорты {#transports}

Выберите транспорт, который сервис предоставляет по вызываемому вами URL. Шлюз
может обслуживать HTTP RPC по одному пути, а обновление до WebSocket — по другому.

| Клиент | Для чего использовать | Выбор транспорта |
| --- | --- | --- |
| `createClient` / `NetronClient` | Независимый от фреймворка RPC к одному бэкенду | `http` по умолчанию или явный `websocket` |
| `HttpClient` | HTTP RPC с аутентификацией или пользовательским middleware | HTTP |
| `WebSocketClient` | Бинарный RPC, инициируемые сервером задачи и события переподключения | WebSocket |
| `createMultiBackendClient` | Несколько бэкендов с отдельными эндпоинтами и политиками | Настройте `http` или `websocket` для каждого бэкенда |
| `NetronReactClient` | Запросы, мутации и подписки на события в React | `http`, `websocket` или специфичный для React режим `auto` |

## HTTP {#http}

Укажите абсолютный базовый URL. Браузерный клиент добавляет `/netron/invoke` и
отправляет JSON-запрос POST. Вызов `connect()` для HTTP инициализирует клиент
локально. Чтобы проверить доступность сервиса, вызовите разрешённую операцию
чтения или его пробу готовности.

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

### Время жизни вызова и повторное воспроизведение {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` — это локальное управляющее состояние, которое никогда не передаётся в
сетевой нагрузке. При отмене промис отклоняется с причиной `signal.reason`.
Дедлайн вызова начинается **до middleware `PRE_REQUEST`** (middleware может
сократить `ctx.request.timeout`, но не может перезапустить или продлить таймер)
и охватывает `PRE_REQUEST`, обнаружение в WebSocket, попытки транспорта, задержку
перед повтором, декодирование тела ответа и middleware `POST_RESPONSE`. Ответ,
заголовки которого пришли до истечения дедлайна, всё равно может завершиться по
таймауту во время чтения тела. Вызов `disconnect()` у `HttpClient` или
закрытие/отключение `WebSocketClient` прерывает все активные и поставленные в
очередь вызовы, чтобы они никогда не возобновились по заменяющему соединению.
Отмена и истечение дедлайна не запускают сетевой повтор и обновление
аутентификации. Прерывание на стороне вызывающего кода не откатывает операцию,
уже принятую сервером.

Для сетевых повторов требуются **оба** параметра: `http.retry: true` у клиента
и `idempotent: true` у вызова. Второй параметр — это утверждение вызывающей
стороны об операции, а не ключ идемпотентности и не гарантия дедупликации на
сервере. Не устанавливайте его для операции записи только потому, что при сбое
соединения не пришёл ответ. Если операцию записи необходимо повторять, используйте
идентификатор доменной операции с семантикой повторного воспроизведения на
стороне сервера. Прямой HTTP-клиент не выводит это свойство из имени метода.

Для фиксированного эндпоинта RPC используйте `http.redirect` в `createClient`
или передайте `redirect: 'error'` напрямую в `HttpClient`. В этом случае Fetch
отклонит перенаправление до повторной отправки запроса по другому адресу. Это
защищает тела публикаций и пользовательские заголовки с учётными данными. При
работе с несколькими бэкендами задайте `http.redirect` для того бэкенда,
которому нужна эта политика. Если параметр не указан, сохраняется поведение
Fetch для перенаправлений по умолчанию.

Хуки запросов сервиса пробрасывают сигнал отмены запроса. Размонтирование
компонента не отменяет мутацию автоматически: её результат на стороне сервера
уже может быть зафиксирован.

### Сетевой формат HTTP {#http-wire-format}

Прямой браузерный транспорт отправляет JSON методом POST на `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Успешный ответ содержит тот же `id`, `success: true` и `data`. Неудачный вызов
содержит `success: false` и структурированный объект `error`. Titan или
вышестоящий шлюз также могут отклонить запрос до его приёма в RPC
некоррелированным HTTP-отказом `429`/`503` (`{ success: false, error: { code, message, details? } }`
без `id`/`data`/`result` или плоским форматом Titan `error: true` без
`id`/`success`/`data`/`result`), сохраняя заголовок `Retry-After` в виде
`HttpRefusalError.retryAfterMs`. Несовпадающий ID, смешанная/некорректная
обёртка или ошибка HTTP, содержащая успешный RPC-ответ, отклоняются с
`InvalidResponseError`. Полезная нагрузка приложения по-прежнему требует
собственных схем валидации во время выполнения: возвращаемый тип TypeScript не
может проверить байты, полученные по сети.

## WebSocket {#websocket}

Используйте URL бинарного WebSocket-слушателя Netron. Дождитесь завершения
`connect()` перед отправкой вызовов — этот метод ожидает рукопожатия Netron.
Используйте прямой клиент для работы с событиями соединения, обнаружением
сервисов или обработчиками задач, инициируемых сервером.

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

Обнаружение сервисов разрешает сетевой идентификатор определения сервиса на
подключённом сервере. Эта функция включается явно — активируйте её только для
доверенного эндпоинта. В качестве альтернативы можно передать известную карту
`serviceDefinitions`. Регистрируйте именованную задачу, инициируемую сервером, с
помощью `socket.onTask(name, handler)`, когда этого требует контракт сервиса.
Метод `discoverServices()` объединяет конкурентные запросы поиска с
автоматическим обнаружением при `invoke()`, тогда как `clearDiscoveryCache()` и
переподключения завершают ожидающие запросы (запоздавшие ответы отклоняются с
`ConnectionError`). Если вызов сталкивается с ошибкой устаревшего определения,
`WebSocketClient` очищает кешированный `defId`, автоматически выполняет повторное
обнаружение и повторяет попытку в рамках того же вызова **только при
`options.idempotent === true`**; неидемпотентные вызовы инвалидируют
кешированное определение и пробрасывают ошибку дальше.

`isConnected()` становится `true`, а событие `'connect'` генерируется только
после завершения рукопожатия Netron. Слушатели сокета привязаны строго к
текущему экземпляру сокета, поэтому колбэки и ответы задач от устаревшего или
закрытого сокета игнорируются.

Для одноранговых WebSocket-соединений метод `WebSocketPeer.connect()` по
умолчанию включает `netronHandshake: true` (обрабатывая текстовое или небольшое
бинарное UTF-8-приветствие `{ type: 'id' }` / `{ type: 'client-id' }` в
пределах `connectTimeout`; низкоуровневый `WebSocketConnection` по умолчанию
задаёт `netronHandshake` равным `false`, закрывает любой сокет в состоянии
`CLOSING` перед переподключением и сопоставляет keep-alive pong-ответы строго
по `keepAlivePingId`). `WebSocketPeer` отправляет `set`, `get`, `call`,
`query_interface` и `invalidate_cache` в позиционном массивном сетевом формате
Titan, делегирует задачи `subscribe`/`unsubscribe`/входящие `emit` общему
`RemoteSubscriptions` и удаляет как кеши определений, так и записи/псевдонимы
обнаруженных сервисов при вызове `invalidateDefinitionCache(pattern)` или
отключении.

### Поведение при переподключении {#reconnect-behaviour}

Автоматическое переподключение включено по умолчанию. Базовый интервал повтора
составляет 1 000 мс, а лимит попыток по умолчанию — `Infinity`. Обычные повторы
используют экспоненциальную задержку с джиттером, ограниченную 30 секундами при
базовом интервале по умолчанию. При перезапуске сервера, объявленном кодом
закрытия 1012, начальная задержка с джиттером составляет 1–3 секунды. Событие
`reconnecting` передаёт фактическую задержку. Исчерпание конечного лимита
переводит состояние в `failed` и генерирует событие `reconnect-failed`. Явный
вызов `disconnect()` завершает цикл переподключения.

Закрытый сокет отклоняет свои незавершённые вызовы. Для прерванной операции
записи проверьте её зафиксированный результат перед повторной отправкой. Что
касается событий, менеджер подписок React повторно регистрирует подписанные
имена после переподключения. Восстанавливайте события, пропущенные во время
сбоя, с помощью курсора сервиса или нового снимка состояния.

Классы прямых клиентов также можно импортировать по отдельности из
`@omnitron-dev/netron-browser/client/http` и
`@omnitron-dev/netron-browser/client/websocket`.

### Выбор лидера WebSocket между вкладками {#multi-tab-leader-election}

Чтобы поддерживать одно общее WebSocket-соединение на профиль браузера между
несколькими открытыми вкладками, используйте `createLeaderElection` из
`@omnitron-dev/netron-browser` (на базе `createWebLocksAdapter` и
`createBroadcastChannelAdapter` либо внедряемых в тестах адаптеров
`ILeaderLock` / `ILeaderChannel`; при отсутствии и Web Locks, и
BroadcastChannel выбрасывает `LeaderElectionUnavailableError`, если только вы
явно не выберете `fallback: 'single-tab'`, который работает в режиме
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

Дескриптор предоставляет поля `mode` (`'coordinated' | 'single-tab'`) и
`leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), используя
отдельный канал управления пульсом, чтобы проверка активности никогда не
перехватывала владение Web Lock. При событии `pagehide` или `freeze` документа
вкладка освобождает свой Web Lock (прерывая все ожидающие в очереди вызовы
`ILeaderLock.acquire(..., signal)`), приостанавливает `broadcast` и доставку
сообщений, пока вкладка скрыта или заморожена, и снова присоединяется при
`pageshow`/`resume`. Когда вкладка-лидер закрывается или вызывает `dispose()`,
браузер освобождает Web Lock и автоматически повышает следующую ожидающую
вкладку.

## Выбор транспорта в React {#react-transport-selection}

Используйте `transport: 'http'` для API, работающего только по HTTP, включая
React-приложение за HTTP-шлюзом. Используйте `'websocket'` для сервиса,
работающего только по WebSocket.

`NetronReactClient` по умолчанию использует `'auto'`. При отсутствии браузерного
`window` он выбирает HTTP. В браузере клиент сначала открывает WebSocket,
дожидается рукопожатия, а затем инициализирует HTTP с тем же настроенным URL.
Вызовы предпочитают подключённый WebSocket и могут использовать инициализированный
HTTP-клиент, пока сокет недоступен. Если начальное WebSocket-соединение не
удаётся, `connect()` отклоняется до инициализации HTTP. Для этого режима
укажите абсолютный базовый HTTP(S)-адрес, который обслуживает как обновление до
WebSocket, так и путь HTTP RPC. Для отдельных эндпоинтов настройте каждый
бэкенд явно.

## Состояние соединения и метрики {#connection-state-and-metrics}

Прямые браузерные клиенты предоставляют методы `getState()` и `getMetrics()`.
Состояния соединения: `disconnected`, `connecting`, `connected`, `reconnecting` и
`failed`. React-компонент внутри `NetronProvider` может читать `state`, `error` и
`reconnect` из `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Эти счётчики относятся к данному клиенту. Поле `avgLatency` является
необязательным и измеряется в миллисекундах. Используйте кеш запросов или
[текучий HTTP-интерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
когда отдельным операциям чтения требуются кеширование или дедупликация.

## Смотрите также {#see-also}

- [Клиенты HTTP и WebSocket](./browser.md)
- [Аутентификация и передача cookie](./auth.md)
- [Подписки в React](./react.md)
- [Маршрутизация между несколькими бэкендами](./multi-backend.md)
