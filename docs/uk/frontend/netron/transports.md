---
sidebar_position: 4
id: "uk/frontend/netron/transports"
slug: "/uk/docs/frontend/netron/transports"
title: "Транспорти"
description: "Оберіть транспорт Netron, обмежте час життя виклику та відстежуйте відновлення з'єднання."
locale: "uk"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Транспорти {#transports}

Оберіть транспорт, який сервіс надає за URL-адресою, до якої ви звертаєтеся. Шлюз може обслуговувати HTTP RPC за одним шляхом, а оновлення до WebSocket — за іншим.

| Клієнт | Для чого використовувати | Вибір транспорту |
| --- | --- | --- |
| `createClient` / `NetronClient` | Незалежний від фреймворку RPC до одного бекенду | `http` за замовчуванням або явно вказаний `websocket` |
| `HttpClient` | HTTP RPC з автентифікацією або власним проміжним ПЗ | HTTP |
| `WebSocketClient` | Бінарний RPC, ініційовані сервером задачі та події повторного підключення | WebSocket |
| `createMultiBackendClient` | Кілька бекендів з окремими кінцевими точками та політиками | Налаштування `http` або `websocket` для кожного бекенду |
| `NetronReactClient` | React-запити, мутації та підписки на події | `http`, `websocket` або специфічний для React режим `auto` |

## HTTP {#http}

Вкажіть абсолютну базову URL-адресу. Браузерний клієнт додає `/netron/invoke` і надсилає JSON POST-запит. Метод HTTP `connect()` ініціалізує клієнт локально. Щоб перевірити, чи доступний сервіс, викличте дозволену операцію читання або його пробу готовності.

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

`signal` — це локальний стан керування, який ніколи не передається в мережевому корисному навантаженні. Скасування відхиляє виклик із причиною `signal.reason`. Граничний термін виконання (deadline) виклику починається **до проміжного ПЗ `PRE_REQUEST`** (проміжне ПЗ може скоротити `ctx.request.timeout`, але не може перезапустити або подовжити таймер) і охоплює `PRE_REQUEST`, виявлення WebSocket, транспортні спроби, затримку перед повтором (backoff), декодування тіла відповіді та проміжне ПЗ `POST_RESPONSE`. Відповідь, заголовки якої надходять до закінчення граничного терміну, все одно може завершитися з перевищенням часу очікування під час читання її тіла. Виклик `disconnect()` на `HttpClient` або закриття/відключення `WebSocketClient` перериває всі активні та поставлені в чергу виклики, тому вони ніколи не відновлюються через нове з'єднання. Скасування та спливання граничного терміну не запускають повторну спробу мережевого запиту чи оновлення автентифікації. Переривання на боці клієнта не відкочує операцію, яку вже прийняв сервер.

Повторні мережеві спроби потребують **обох** параметрів: `http.retry: true` на рівні клієнта та `idempotent: true` на рівні виклику. Другий параметр — це твердження клієнта щодо характеру операції, а не ключ ідемпотентності чи гарантія дедуплікації на сервері. Не встановлюйте його для операції запису лише тому, що розірване з'єднання не повернуло відповіді. Якщо запис потрібно повторити, використовуйте ідентифікатор доменної операції із серверною семантикою повторного відтворення. Прямий HTTP-клієнт не виводить цю властивість із назви методу.

Для фіксованої кінцевої точки RPC використовуйте `http.redirect` у `createClient` або передавайте `redirect: 'error'` безпосередньо в `HttpClient`. Тоді Fetch відхилятиме перенаправлення до повторного надсилання запиту на іншу адресу. Це захищає тіла публікацій і користувацькі заголовки з обліковими даними. За наявності кількох бекендів встановлюйте `http.redirect` для того бекенду, якому потрібна ця політика. Якщо параметр не вказано, зберігається стандартна поведінка Fetch щодо перенаправлень.

Хуки запитів сервісу передають сигнал скасування запиту. Демонтування компонента не скасовує мутацію автоматично: її результат на сервері вже може бути зафіксовано.

### Мережевий формат HTTP {#http-wire-format}

Прямий браузерний транспорт надсилає JSON методом POST на `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Успішна відповідь містить той самий `id`, `success: true` та `data`. Невдалий виклик містить `success: false` та структуроване поле `error`. Titan або вищестоящий шлюз також можуть відхилити запит ще до допуску в RPC некорельованою HTTP-відмовою `429`/`503` (`{ success: false, error: { code, message, details? } }` без `id`/`data`/`result` або пласким `error: true` від Titan без `id`/`success`/`data`/`result`), зберігаючи заголовок `Retry-After` як `HttpRefusalError.retryAfterMs`. Невідповідний ID, змішана або некоректна обгортка чи HTTP-помилка, що містить успішну RPC-відповідь, відхиляються з помилкою `InvalidResponseError`. Корисні навантаження застосунку все одно потребують власних схем перевірки під час виконання; тип повернення TypeScript не може провалідувати байти, отримані через мережу.

## WebSocket {#websocket}

Використовуйте URL-адресу бінарного WebSocket-слухача Netron. Дочекайтеся завершення `connect()` перед виконанням викликів — цей метод очікує на рукостискання Netron. Використовуйте прямий клієнт для обробки подій з'єднання, виявлення сервісів або обробників задач, ініційованих сервером.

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

Виявлення сервісів визначає мережевий ідентифікатор визначення сервісу на підключеному сервері. Воно вимкнене за замовчуванням — вмикайте його лише для довіреної кінцевої точки. Як альтернативу передайте відому мапу `serviceDefinitions`. Реєструйте іменовану задачу, ініційовану сервером, за допомогою `socket.onTask(name, handler)`, коли цього вимагає контракт сервісу. Метод `discoverServices()` об'єднує одночасні пошуки з автоматичним виявленням під час `invoke()`, тоді як `clearDiscoveredDefinitions()` і повторні підключення завершують незавершені запити пошуку (запізнілі відповіді відхиляються з `ConnectionError`). Якщо виклик стикається з помилкою застарілого визначення, `WebSocketClient` очищає кешований `defId` та автоматично виконує повторне виявлення і повторну спробу в межах того самого виклику **лише тоді, коли `options.idempotent === true`**; неідемпотентні виклики інвалідують кешоване визначення та прокидають помилку далі.

`isConnected()` повертає `true`, а подія `'connect'` генерується лише після завершення рукостискання Netron. Слухачі сокета жорстко прив'язані до поточного екземпляра сокета, тому зворотні виклики або відповіді на задачі від застарілого чи закритого сокета ігноруються.

Для однорангових WebSocket-з'єднань `WebSocketPeer.connect()` вмикає `netronHandshake: true` за замовчуванням (що охоплює текстове або невелике бінарне UTF-8-привітання `{ type: 'id' }` / `{ type: 'client-id' }` у межах `connectTimeout`; базовий `WebSocketConnection` за замовчуванням має `netronHandshake`, установлений у `false`, закриває будь-який сокет у стані `CLOSING` перед повторним підключенням і зіставляє keep-alive pong-пакети суворо за `keepAlivePingId`). `WebSocketPeer` надсилає `set`, `get`, `call`, `query_interface` та `invalidate_cache` у позиційному масивному мережевому форматі Titan, делегує задачі `subscribe`/`unsubscribe`/вхідні `emit` спільному `RemoteSubscriptions`, а також очищає як кеші визначень, так і записи/псевдоніми сервісів виявлення під час `invalidateDefinitionCache(pattern)` або відключення.

### Поведінка повторного підключення {#reconnect-behaviour}

Автоматичне повторне підключення увімкнене за замовчуванням. Базовий інтервал повторної спроби становить 1 000 мс, а стандартний ліміт спроб — `Infinity`. Звичайні повторні спроби використовують експоненціальну затримку з випадковим розкидом (jitter), обмежену 30 секундами за стандартної бази. Перезапуск сервера, повідомлений кодом закриття 1012, отримує початкову затримку з розкидом 1–3 секунди. Подія `reconnecting` надає фактичну затримку. Вичерпання скінченного ліміту переводить стан у `failed` і генерує подію `reconnect-failed`. Явний виклик `disconnect()` завершує цикл повторного підключення.

Закритий сокет відхиляє свої незавершені виклики. Для перерваної операції запису перевірте її зафіксований результат перед повторним надсиланням. Щодо подій, менеджер підписок React повторно реєструє підписані назви після відновлення з'єднання. Події, пропущені під час простою, відновлюйте за допомогою курсора сервісу або свіжого знімка стану.

Класи прямих клієнтів також можна імпортувати окремо з `@omnitron-dev/netron-browser/client/http` та `@omnitron-dev/netron-browser/client/websocket`.

### Вибір лідера WebSocket між вкладками {#multi-tab-leader-election}

Щоб підтримувати одне спільне WebSocket-з'єднання на профіль браузера між кількома відкритими вкладками, використовуйте `createLeaderElection` з `@omnitron-dev/netron-browser` (працює на базі `createWebLocksAdapter` і `createBroadcastChannelAdapter`, або адаптерів `ILeaderLock` / `ILeaderChannel`, що впроваджуються в тестах; викидає `LeaderElectionUnavailableError`, якщо недоступні ні Web Locks, ні BroadcastChannel, якщо ви явно не вказали `fallback: 'single-tab'`, який працює в режимі `mode: 'single-tab'` із локальною самодоставкою через мікрозадачі):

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

Дескриптор надає `mode` (`'coordinated' | 'single-tab'`) та `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), використовуючи окремий контрольний канал пульсу (heartbeat), щоб перевірка активності ніколи не перехоплювала володіння Web Lock. Під час події `pagehide` або `freeze` документа вкладка звільняє свій Web Lock (перериваючи будь-який поставлений у чергу виклик `ILeaderLock.acquire(..., signal)`), призупиняє `broadcast`/доставку, поки вона прихована або заморожена, і повторно приєднується на `pageshow`/`resume`. Коли вкладка-лідер закривається або викликає `dispose()`, браузер звільняє Web Lock і автоматично підвищує наступну вкладку, що очікує.

## Вибір транспорту в React {#react-transport-selection}

Використовуйте `transport: 'http'` для API, що працює лише через HTTP, включно з React-застосунком за HTTP-шлюзом. Використовуйте `'websocket'` для сервісу, що працює лише через WebSocket.

`NetronReactClient` за замовчуванням використовує режим `'auto'`. За відсутності браузерного `window` він обирає HTTP. У браузері він спочатку відкриває WebSocket, очікує на рукостискання, а потім ініціалізує HTTP з тією самою налаштованою URL-адресою. Виклики надають перевагу підключеному WebSocket і можуть використовувати ініціалізований HTTP-клієнт, поки сокет недоступний. Якщо початкове WebSocket-з'єднання не вдається, `connect()` відхиляється до ініціалізації HTTP. Для цього режиму вкажіть абсолютну базову адресу HTTP(S), яка обслуговує як оновлення до WebSocket, так і шлях HTTP RPC. Для окремих кінцевих точок налаштуйте кожен бекенд явно.

## Стан з'єднання та метрики {#connection-state-and-metrics}

Прямі браузерні клієнти надають методи `getState()` та `getMetrics()`. Станами з'єднання є `disconnected`, `connecting`, `connected`, `reconnecting` та `failed`. React-компонент усередині `NetronProvider` може зчитувати `state`, `error` і `reconnect` із `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ці лічильники належать цьому клієнту. Поле `avgLatency` є необов'язковим і вимірюється в мілісекундах. Використовуйте кеш запитів або [плинний інтерфейс HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), коли окремі операції читання потребують кешування чи дедуплікації.

## Дивіться також {#see-also}

- [Клієнти HTTP та WebSocket](./browser.md)
- [Автентифікація та транспорт cookie](./auth.md)
- [Підписки React](./react.md)
- [Маршрутизація між кількома бекендами](./multi-backend.md)
