---
sidebar_position: 4
id: "uk/frontend/netron/transports"
slug: "/uk/docs/frontend/netron/transports"
title: "Транспорти"
description: "Вибір транспорту Netron, обмеження часу життя виклику та відстеження відновлення з'єднання."
locale: "uk"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Транспорти {#transports}

Обирайте транспорт, який сервіс надає за адресою URL, до якої ви звертаєтеся. Шлюз може обслуговувати HTTP RPC за одним шляхом, а оновлення до WebSocket — за іншим.

| Клієнт | Призначення | Вибір транспорту |
| --- | --- | --- |
| `createClient` / `NetronClient` | Незалежний від фреймворку RPC до одного бекенду | `http` за замовчуванням або явно `websocket` |
| `HttpClient` | HTTP RPC з автентифікацією або власним middleware | HTTP |
| `WebSocketClient` | Бінарний RPC, ініційовані сервером задачі та події перепідключення | WebSocket |
| `createMultiBackendClient` | Кілька бекендів з окремими кінцевими точками та політиками | Налаштування `http` або `websocket` для кожного бекенду |
| `NetronReactClient` | Запити, мутації та підписки на події в React | `http`, `websocket` або специфічний для React режим `auto` |

## HTTP {#http}

Вкажіть абсолютний базовий URL. Браузерний клієнт додає `/netron/invoke` і надсилає JSON POST-запит. Метод `connect()` для HTTP ініціалізує клієнт локально. Щоб перевірити доступність сервісу, викличте дозволену операцію читання або його пробу готовності.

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

### Час життя виклику та повторне відтворення {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` є локальним станом керування і ніколи не входить до мережевого корисного навантаження. Скасування відхиляє проміс із причиною `signal.reason`. Кінцевий термін виклику починає відлік **до `PRE_REQUEST` middleware** (middleware може скоротити `ctx.request.timeout`, але не може перезапустити або продовжити відлік) і охоплює `PRE_REQUEST`, виявлення у WebSocket, транспортні спроби, затримку перед повтором, декодування тіла відповіді та `POST_RESPONSE` middleware. Відповідь, заголовки якої надійшли до завершення кінцевого терміну, все одно може завершитися з тайм-аутом під час читання тіла. Виклик `disconnect()` на `HttpClient` або закриття/відключення `WebSocketClient` перериває всі активні та поставлені в чергу виклики, тож вони ніколи не відновляться через нове з'єднання. Скасування та спливання кінцевого терміну не запускають мережевих повторних спроб чи оновлення автентифікації. Переривання з боку ініціатора не відкочує операцію, яку сервер уже прийняв.

Для мережевих повторних спроб потрібні **обидва** параметри: `http.retry: true` на клієнті та `idempotent: true` у виклику. Другий параметр є твердженням ініціатора виклику щодо операції, а не ключем ідемпотентності чи гарантією дедуплікації на боці сервера. Не встановлюйте його для операції запису лише тому, що збій з'єднання не повернув відповіді. Використовуйте доменний ідентифікатор операції із серверною семантикою повторного відтворення, коли операцію запису потрібно повторити. Прямий HTTP-клієнт не виводить цю властивість із назви методу.

Для фіксованої кінцевої точки RPC використовуйте `http.redirect` у `createClient` або передайте `redirect: 'error'` безпосередньо до `HttpClient`. Тоді Fetch відхилить перенаправлення до того, як повторно надішле запит за іншою адресою. Це захищає тіла публікацій і власні заголовки облікових даних. За наявності кількох бекендів встановіть `http.redirect` для того бекенду, якому потрібна ця політика. Якщо параметр не вказано, зберігається стандартна поведінка Fetch щодо перенаправлень.

Хуки запитів сервісу переадресовують сигнал скасування запиту. Розмонтування компонента не скасовує мутацію автоматично: її результат на боці сервера вже може бути зафіксованим.

### Мережевий формат HTTP {#http-wire-format}

Прямий браузерний транспорт надсилає JSON методом POST на `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Успішна відповідь містить той самий `id`, `success: true` і `data`. Невдалий виклик містить `success: false` та структурований об'єкт `error`. Titan або вищестоящий шлюз також можуть відхилити запит до допуску в RPC некорельованою HTTP-відмовою `429`/`503` (`{ success: false, error: { code, message, details? } }` без `id`/`data`/`result` або пласким `error: true` від Titan без `id`/`success`/`data`/`result`), зберігаючи значення `Retry-After` у `HttpRefusalError.retryAfterMs`. Невідповідний ID, змішана чи пошкоджена обгортка або HTTP-помилка, що несе ознаку успіху RPC, відхиляються з помилкою `InvalidResponseError`. Корисні навантаження застосунку все одно потребують власних схем часу виконання; тип повернення TypeScript не може валідувати байти, отримані з мережі.

## WebSocket {#websocket}

Використовуйте URL бінарного WebSocket-слухача Netron. Дочекайтеся завершення `connect()` перед виконанням викликів — цей метод очікує завершення рукостискання Netron. Використовуйте прямий клієнт для подій з'єднання, виявлення сервісів або обробників ініційованих сервером задач.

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

Виявлення сервісів визначає мережевий ідентифікатор визначення сервісу на підключеному сервері. Воно вимкнене за замовчуванням — вмикайте його лише для довіреної кінцевої точки. Альтернативно можна передати відому карту `serviceDefinitions`. Реєструйте іменовану задачу, ініційовану сервером, через `socket.onTask(name, handler)`, коли цього вимагає контракт сервісу. `discoverServices()` об'єднує одночасні запити пошуку з автоматичним виявленням в `invoke()`, тоді як `clearDiscoveryCache()` та перепідключення скасовують очікуючі пошуки (пізні відповіді відхиляються з помилкою `ConnectionError`). Якщо під час виклику виникає помилка застарілого визначення, `WebSocketClient` очищує кешований `defId` та автоматично виконує повторне виявлення і повторну спробу в межах того ж виклику **лише коли `options.idempotent === true`**; неідемпотентні виклики інвалідують кешоване визначення та повторно викидають помилку.

`isConnected()` повертає `true`, а подія `'connect'` генерується лише після завершення рукостискання Netron. Слухачі сокета жорстко прив'язані до поточного екземпляра сокета, тому зворотні виклики або відповіді на задачі від виведеного з експлуатації/закритого сокета ігноруються.

Для однорангових WebSocket-з'єднань `WebSocketPeer.connect()` вмикає `netronHandshake: true` за замовчуванням (охоплюючи текстове або невелике бінарне UTF-8 привітання `{ type: 'id' }` / `{ type: 'client-id' }` у межах `connectTimeout`; низькорівневий `WebSocketConnection` за замовчуванням встановлює `netronHandshake` у `false`, закриває будь-який сокет у стані `CLOSING` перед перепідключенням і зіставляє keep-alive pong-відповіді суворо за `keepAlivePingId`). `WebSocketPeer` надсилає `set`, `get`, `call`, `query_interface` та `invalidate_cache` у позиційному масивному мережевому форматі Titan, делегує `subscribe`/`unsubscribe`/вхідні задачі `emit` спільному `RemoteSubscriptions` і видаляє як кеші визначень, так і записи/псевдоніми сервісів виявлення при виклику `invalidateDefinitionCache(pattern)` або при відключенні.

### Поведінка під час перепідключення {#reconnect-behaviour}

Автоматичне перепідключення увімкнене за замовчуванням. Базовий інтервал повторних спроб становить 1 000 мс, а стандартний ліміт спроб — `Infinity`. Звичайні повторні спроби використовують експоненційну затримку з випадковим розкидом, обмежену 30 секундами за базового інтервалу за замовчуванням. Перезапуск сервера, оголошений кодом закриття 1012, отримує початкову затримку з розкидом у 1–3 секунди. Подія `reconnecting` передає фактичну затримку. Вичерпання скінченного ліміту переводить стан у `failed` і генерує подію `reconnect-failed`. Явний виклик `disconnect()` завершує цикл перепідключення.

Закритий сокет відхиляє всі свої очікуючі виклики. Для перерваної операції запису перевірте її зафіксований результат перед повторним надсиланням. Щодо подій, менеджер підписок React повторно реєструє назви підписок після перепідключення. Відновлюйте події, пропущені під час простою, використовуючи курсор сервісу або свіжий знімок стану.

Класи прямих клієнтів також можна імпортувати окремо з `@omnitron-dev/netron-browser/client/http` та `@omnitron-dev/netron-browser/client/websocket`.

### Вибір лідера WebSocket між вкладками {#multi-tab-leader-election}

Щоб підтримувати одне спільне WebSocket-з'єднання на профіль браузера між кількома відкритими вкладками, використовуйте `createLeaderElection` з `@omnitron-dev/netron-browser` (на базі `createWebLocksAdapter` та `createBroadcastChannelAdapter` або ін'єктованих адаптерів `ILeaderLock` / `ILeaderChannel` у тестах; викидає `LeaderElectionUnavailableError`, якщо відсутні і Web Locks, і BroadcastChannel, якщо тільки ви явно не оберете `fallback: 'single-tab'`, що працює в режимі `mode: 'single-tab'` із локальною самодоставкою через мікрозадачі):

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

Дескриптор надає поля `mode` (`'coordinated' | 'single-tab'`) і `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), використовуючи окремий канал керування heartbeat-сигналами, щоб перевірка активності ніколи не перехоплювала володіння Web Lock. Під час подій `pagehide` або `freeze` документа вкладка звільняє свій Web Lock (перериваючи будь-який поставлений у чергу `ILeaderLock.acquire(..., signal)`), призупиняє `broadcast`/доставку, поки вона прихована або заморожена, та повторно приєднується при `pageshow`/`resume`. Коли вкладка-лідер закривається або викликає `dispose()`, браузер звільняє Web Lock і автоматично підвищує наступну вкладку в черзі.

## Вибір транспорту в React {#react-transport-selection}

Використовуйте `transport: 'http'` для API, що працює лише через HTTP, зокрема для React-застосунку за HTTP-шлюзом. Використовуйте `'websocket'` для сервісу, що працює лише через WebSocket.

`NetronReactClient` за замовчуванням використовує режим `'auto'`. За відсутності браузерного `window` він обирає HTTP. У браузері він спочатку відкриває WebSocket, очікує рукостискання, а потім ініціалізує HTTP із тим самим налаштованим URL. Виклики надають перевагу підключеному WebSocket і можуть використовувати ініціалізований HTTP-клієнт, поки сокет недоступний. Якщо початкове WebSocket-з'єднання не вдається, `connect()` завершується відхиленням до ініціалізації HTTP. Для цього режиму вкажіть абсолютну базову адресу HTTP(S), яка обслуговує як оновлення до WebSocket, так і шлях HTTP RPC. Для окремих кінцевих точок налаштуйте кожен бекенд явно.

## Стан з'єднання та метрики {#connection-state-and-metrics}

Прямі браузерні клієнти надають методи `getState()` та `getMetrics()`. Можливі стани з'єднання: `disconnected`, `connecting`, `connected`, `reconnecting` та `failed`. React-компонент усередині `NetronProvider` може зчитувати `state`, `error` та `reconnect` із `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ці лічильники належать конкретному клієнту. Поле `avgLatency` є необов'язковим і вимірюється в мілісекундах. Використовуйте кеш запитів або [текучий HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), коли окремі операції читання потребують кешування або дедуплікації.

## Дивіться також {#see-also}

- [Клієнти HTTP та WebSocket](./browser.md)
- [Автентифікація та транспорт через cookie](./auth.md)
- [Підписки в React](./react.md)
- [Маршрутизація між кількома бекендами](./multi-backend.md)
