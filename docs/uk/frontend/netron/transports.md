---
sidebar_position: 4
id: "uk/frontend/netron/transports"
slug: "/uk/docs/frontend/netron/transports"
title: "Транспорти"
description: "Виберіть транспорт Netron, обмежте час життя виклику та відстежуйте відновлення з'єднання."
locale: "uk"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Транспорти {#transports}

Виберіть транспорт, який сервіс надає за URL-адресою, до якої ви звертаєтеся. Шлюз
може обслуговувати HTTP RPC за одним шляхом і оновлення з'єднання WebSocket — за іншим.

| Клієнт | Для чого використовувати | Вибір транспорту |
| --- | --- | --- |
| `createClient` / `NetronClient` | Незалежний від фреймворку RPC до одного бекенду | `http` за замовчуванням або явно `websocket` |
| `HttpClient` | HTTP RPC з автентифікацією або власним проміжним ПЗ | HTTP |
| `WebSocketClient` | Бінарний RPC, ініційовані сервером завдання та події перепідключення | WebSocket |
| `createMultiBackendClient` | Кілька бекендів з окремими кінцевими точками та політиками | Налаштування `http` або `websocket` для кожного бекенду |
| `NetronReactClient` | Запити, мутації та підписки на події у React | `http`, `websocket` або специфічний для React режим `auto` |

## HTTP {#http}

Вкажіть абсолютний базовий URL. Браузерний клієнт додає `/netron/invoke` і
надсилає JSON-запит методом POST. Метод `connect()` для HTTP ініціалізує клієнт локально. Щоб перевірити
доступність сервісу, викличте дозволену операцію читання або його пробу готовності.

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

`signal` — це локальний стан керування, він ніколи не є частиною мережевого корисного навантаження. Скасування
відхиляє проміс із причиною `signal.reason`. Дедлайн охоплює спроби транспорту, затримку перед повтором,
декодування тіла відповіді та проміжне ПЗ обробки відповіді. Відповідь, заголовки якої надійшли
до спливання дедлайну, все одно може завершитися за таймаутом під час читання її тіла.
Скасування та спливання дедлайну не запускають повторну спробу мережевого запиту чи оновлення автентифікації.
Переривання з боку викликача не відкочує операцію, яку сервер уже прийняв.

Повторні мережеві спроби потребують **обох** параметрів: `http.retry: true` на рівні клієнта та `idempotent: true`
на рівні виклику. Другий параметр — це твердження викликача щодо властивостей операції,
а не ключ ідемпотентності чи серверна гарантія дедуплікації. Не встановлюйте його для
операції запису лише тому, що обірване з'єднання не повернуло відповіді. Використовуйте доменний
ідентифікатор операції із серверною семантикою повторного відтворення, коли запис потрібно повторювати.
Прямий HTTP-клієнт не виводить цю властивість із назви методу.

Для фіксованої кінцевої точки RPC використовуйте `http.redirect` у `createClient` або передайте
`redirect: 'error'` безпосередньо в `HttpClient`.
Тоді Fetch відхилить перенаправлення перед повторним відтворенням запиту на іншу адресу.
Це захищає тіла запитів на публікацію та користувацькі заголовки облікових даних. У разі використання кількох
бекендів встановлюйте `http.redirect` для того бекенду, якому потрібна ця політика. Якщо не вказувати
цей параметр, зберігається стандартна поведінка перенаправлення Fetch.

Хуки запитів сервісу прокидають сигнал скасування запиту. Розмонтування компонента не
скасовує мутацію автоматично: її результат на сервері може бути вже зафіксованим.

### Мережевий формат HTTP {#http-wire-format}

Прямий браузерний транспорт надсилає JSON методом POST на `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Успішна відповідь містить той самий `id`, `success: true` і `data`.
Невдалий виклик містить `success: false` і структурований об'єкт `error`. Titan також може
відхилити запит до допуску в RPC із транспортною помилкою HTTP. Клієнт
розрізняє таку відмову та успішну RPC-обгортку. Невідповідний ID,
некоректна обгортка або помилка HTTP, що несе ознаку успіху RPC, відхиляються.
Корисні навантаження застосунку все одно потребують власних схем валідації під час виконання; тип повернення TypeScript
не може перевірити байти, отримані через мережу.

## WebSocket {#websocket}

Використовуйте URL бінарного слухача Netron WebSocket. Дочекайтеся виконання `connect()` перед тим,
як здійснювати виклики — він очікує на завершення рукостискання Netron. Використовуйте прямий клієнт для
подій з'єднання, виявлення сервісів або обробників завдань, ініційованих сервером.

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

Виявлення сервісів визначає мережевий ідентифікатор визначення сервісу на підключеному
сервері. Ця можливість є опціональною (opt-in) — вмикайте її лише для довіреної кінцевої точки. Альтернативно
надайте відому мапу `serviceDefinitions`. Реєструйте іменоване ініційоване сервером завдання
за допомогою `socket.onTask(name, handler)`, коли цього вимагає контракт сервісу.

### Поведінка при повторному підключенні {#reconnect-behaviour}

Автоматичне повторне підключення увімкнене за замовчуванням. Базовий інтервал повтору становить 1 000 мс,
а обмеження кількості спроб за замовчуванням — `Infinity`. Звичайні повторні спроби використовують експоненційну
затримку з джитером, обмежену 30 секундами за базового інтервалу за замовчуванням. Перезапуск сервера,
про який повідомляє код закриття 1012, отримує початкову затримку з джитером у межах 1–3 секунд.
Подія `reconnecting` розкриває фактичну затримку. Вичерпання скінченного ліміту
переводить стан у `failed` та генерує подію `reconnect-failed`. Явний виклик `disconnect()`
припиняє цикл повторного підключення.

Закритий сокет відхиляє свої виклики, що очікують на виконання. Для перерваного запису
перевірте його зафіксований результат перед повторним надсиланням. Щодо подій, менеджер підписок React
повторно реєструє підписані назви після відновлення з'єднання. Відновлюйте
події, пропущені під час простою, за допомогою курсора сервісу або свіжого знімка стану.

Класи прямих клієнтів також можна імпортувати окремо з
`@omnitron-dev/netron-browser/client/http` та
`@omnitron-dev/netron-browser/client/websocket`.

### Вибір лідера WebSocket між вкладками {#multi-tab-leader-election}

Щоб підтримувати один спільний WebSocket на профіль браузера між кількома відкритими вкладками, використовуйте
`createLeaderElection` з `@omnitron-dev/netron-browser` (працює на основі
`createWebLocksAdapter` і `createBroadcastChannelAdapter`, або інжектованих адаптерів
`ILeaderLock` / `ILeaderChannel` у тестах; викидає
`LeaderElectionUnavailableError`, коли відсутні як Web Locks, так і BroadcastChannel):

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

Коли вкладка-лідер закривається або викликає `dispose()`, браузер звільняє Web Lock
і автоматично призначає лідером наступну вкладку в черзі очікування.

## Вибір транспорту в React {#react-transport-selection}

Використовуйте `transport: 'http'` для API, що працює лише через HTTP, зокрема для React-застосунку
за HTTP-шлюзом. Використовуйте `'websocket'` для сервісу, що працює лише через WebSocket.

`NetronReactClient` за замовчуванням використовує `'auto'`. Без браузерного об'єкта `window` він обирає
HTTP. У браузері він спочатку відкриває WebSocket, очікує рукостискання, а потім
ініціалізує HTTP з тим самим налаштованим URL. Виклики надають перевагу підключеному
WebSocket і можуть використовувати ініціалізований HTTP-клієнт, доки сокет недоступний.
Якщо початкове підключення WebSocket не вдається, `connect()` відхиляється до ініціалізації HTTP.
Для цього режиму вкажіть абсолютну базову адресу HTTP(S), яка обслуговує
як оновлення до WebSocket, так і шлях HTTP RPC. Для окремих кінцевих точок
налаштуйте кожен бекенд явно.

## Стан з'єднання та метрики {#connection-state-and-metrics}

Прямі браузерні клієнти надають методи `getState()` та `getMetrics()`.
Стани з'єднання: `disconnected`, `connecting`, `connected`,
`reconnecting` та `failed`. Компонент React усередині `NetronProvider`
може читати `state`, `error` та `reconnect` із `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ці лічильники належать цьому клієнту. Поле `avgLatency` є необов'язковим і вимірюється
в мілісекундах. Використовуйте кеш запитів або [гнучкий HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
коли окремі операції читання потребують кешування чи дедуплікації.

## Див. також {#see-also}

- [Клієнти HTTP та WebSocket](./browser.md)
- [Автентифікація та транспорт через cookie](./auth.md)
- [Підписки в React](./react.md)
- [Маршрутизація між кількома бекендами](./multi-backend.md)
