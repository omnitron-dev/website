---
sidebar_position: 4
id: "ru/frontend/netron/transports"
slug: "/ru/docs/frontend/netron/transports"
title: "Транспорты"
description: "Выберите транспорт Netron, ограничьте время жизни вызова и отслеживайте восстановление соединения."
locale: "ru"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Транспорты {#transports}

Выберите транспорт, который сервис предоставляет по вызываемому URL. Шлюз может обслуживать HTTP RPC по одному пути, а WebSocket-подключения — по другому.

| Клиент | Назначение | Выбор транспорта |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC к одному бэкенду без привязки к фреймворку | `http` по умолчанию или явно указанный `websocket` |
| `HttpClient` | HTTP RPC с аутентификацией или пользовательским middleware | HTTP |
| `WebSocketClient` | Бинарный RPC, инициируемые сервером задачи и события переподключения | WebSocket |
| `createMultiBackendClient` | Несколько бэкендов с отдельными эндпоинтами и политиками | Настройка `http` или `websocket` для каждого бэкенда |
| `NetronReactClient` | React-запросы, мутации и подписки на события | `http`, `websocket` или специфичный для React режим `auto` |

## HTTP {#http}

Укажите абсолютный базовый URL. Браузерный клиент добавляет `/netron/invoke` и отправляет JSON-запрос методом POST. Вызов `connect()` для HTTP инициализирует клиент локально. Чтобы проверить доступность сервиса, выполните разрешённый вызов чтения или обратитесь к его пробе готовности.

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

`signal` — это локальное состояние управления, которое никогда не передаётся в сетевой нагрузке. При отмене промис отклоняется с причиной `signal.reason`. Дедлайн охватывает попытки транспортного уровня, задержки повторных попыток (backoff), декодирование тела ответа и middleware обработки ответа. Ответ, заголовки которого пришли до истечения дедлайна, всё равно может завершиться по таймауту во время чтения тела. Отмена и истечение дедлайна не запускают сетевой повтор или обновление авторизации. Прерывание вызова на стороне инициатора не откатывает операцию, уже принятую сервером.

Для сетевых повторов требуются **оба** параметра: `http.retry: true` на клиенте и `idempotent: true` при вызове. Второй параметр — это утверждение вызывающей стороны о характере операции, а не ключ идемпотентности или гарантия дедупликации на сервере. Не устанавливайте его для операции записи только потому, что оборвавшееся соединение не вернуло ответ. Используйте идентификатор доменной операции с серверной семантикой повторного воспроизведения, если запись должна повторяться. Прямой HTTP-клиент не выводит это свойство из имени метода.

Для фиксированного эндпоинта RPC используйте `http.redirect` в `createClient` или передайте `redirect: 'error'` напрямую в `HttpClient`. Тогда Fetch отклонит перенаправление до повторной отправки запроса на другой адрес. Это защищает тела публикаций и пользовательские заголовки с учётными данными. При работе с несколькими бэкендами задайте `http.redirect` для того бэкенда, которому нужна такая политика. Если параметр не указан, сохраняется поведение перенаправления Fetch по умолчанию.

Хуки запросов сервиса пробрасывают сигнал отмены запроса. Размонтирование компонента не отменяет мутацию автоматически: её результат на сервере уже может быть зафиксирован.

### Сетевой формат HTTP {#http-wire-format}

Прямой браузерный транспорт отправляет JSON методом POST на `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Успешный ответ содержит тот же `id`, `success: true` и `data`. Неудачный вызов содержит `success: false` и структурированный объект `error`. Titan также может отклонить запрос до приёма в RPC с транспортной ошибкой HTTP. Клиент отличает такой отказ от успешной RPC-обёртки. Несовпадающий ID, некорректная обёртка или ошибка HTTP, содержащая признак успеха RPC, отклоняются. Полезным нагрузкам приложения по-прежнему требуются собственные runtime-схемы; возвращаемый тип TypeScript не может проверить байты, полученные по сети.

## WebSocket {#websocket}

Используйте URL бинарного WebSocket-слушателя Netron. Дождитесь завершения `connect()`, прежде чем выполнять вызовы: он ожидает рукопожатия Netron. Используйте прямой клиент для работы с событиями соединения, обнаружением сервисов или обработчиками задач, инициируемых сервером.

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

Обнаружение сервисов определяет сетевой идентификатор определения сервиса (wire definition ID) на подключённом сервере. Эта возможность включается явно — активируйте её только для доверенных эндпоинтов. В качестве альтернативы передайте известную карту `serviceDefinitions`. Если этого требует контракт сервиса, зарегистрируйте именованную задачу, инициируемую сервером, с помощью `socket.onTask(name, handler)`.

### Поведение при переподключении {#reconnect-behaviour}

Автоматическое переподключение включено по умолчанию. Базовый интервал повтора составляет 1 000 мс, а лимит попыток по умолчанию равен `Infinity`. Обычные повторы используют экспоненциальную задержку с джиттером, ограниченную 30 секундами при базовом интервале по умолчанию. Перезапуск сервера, о котором сообщает код закрытия 1012, получает начальную задержку со случайным разбросом в 1–3 секунды. Событие `reconnecting` передаёт фактическую задержку. Исчерпание конечного лимита переводит состояние в `failed` и порождает событие `reconnect-failed`. Явный вызов `disconnect()` завершает цикл переподключений.

Закрытый сокет отклоняет ожидающие вызовы. Для прерванной операции записи проверьте её зафиксированный результат перед повторной отправкой. Для событий менеджер подписок React повторно регистрирует подписанные имена после переподключения. Восстанавливайте события, пропущенные во время сбоя, с помощью курсора сервиса или свежего снимка состояния.

Классы прямых клиентов также можно импортировать по отдельности из `@omnitron-dev/netron-browser/client/http` и `@omnitron-dev/netron-browser/client/websocket`.

### Выбор лидера WebSocket между вкладками {#multi-tab-leader-election}

Чтобы поддерживать одно общее WebSocket-соединение на профиль браузера между несколькими открытыми вкладками, используйте `createLeaderElection` из `@omnitron-dev/netron-browser` (основано на `createWebLocksAdapter` и `createBroadcastChannelAdapter` либо на внедряемых в тестах адаптерах `ILeaderLock` / `ILeaderChannel`; выбрасывает `LeaderElectionUnavailableError`, если отсутствуют и Web Locks, и BroadcastChannel):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Когда вкладка-лидер закрывается или вызывает `dispose()`, браузер освобождает Web Lock и автоматически повышает следующую ожидающую вкладку.

## Выбор транспорта в React {#react-transport-selection}

Используйте `transport: 'http'` для API, работающих только по HTTP, включая React-приложение за HTTP-шлюзом. Используйте `'websocket'` для сервиса, работающего только по WebSocket.

По умолчанию `NetronReactClient` использует `'auto'`. Без браузерного объекта `window` он выбирает HTTP. В браузере он сначала открывает WebSocket, дожидается рукопожатия, а затем инициализирует HTTP с тем же настроенным URL. Вызовы отдают предпочтение подключённому WebSocket и могут использовать инициализированный HTTP-клиент, пока сокет недоступен. Если первоначальное подключение по WebSocket завершается ошибкой, `connect()` отклоняется до инициализации HTTP. Для этого режима укажите абсолютный базовый URL HTTP(S), который обслуживает как обновление соединения до WebSocket, так и путь HTTP RPC. Для раздельных эндпоинтов настраивайте каждый бэкенд явно.

## Состояние соединения и метрики {#connection-state-and-metrics}

Прямые браузерные клиенты предоставляют методы `getState()` и `getMetrics()`. Возможные состояния соединения: `disconnected`, `connecting`, `connected`, `reconnecting` и `failed`. React-компонент внутри `NetronProvider` может считывать `state`, `error` и `reconnect` через `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Эти счётчики относятся к конкретному клиенту. Поле `avgLatency` является опциональным и измеряется в миллисекундах. Используйте кэш запросов или [текучий HTTP-интерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), когда отдельным операциям чтения требуется кэширование или дедупликация.

## Смотрите также {#see-also}

- [Клиенты HTTP и WebSocket](./browser.md)
- [Аутентификация и транспорт через cookie](./auth.md)
- [Подписки в React](./react.md)
- [Маршрутизация между несколькими бэкендами](./multi-backend.md)
