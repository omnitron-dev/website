---
sidebar_position: 4
id: "uk/frontend/netron/transports"
slug: "/uk/docs/frontend/netron/transports"
title: "Транспорти"
description: "Оберіть транспорт Netron, обмежте час життя виклику та відстежуйте відновлення з'єднання."
locale: "uk"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Транспорти {#transports}

Оберіть транспорт, який сервіс надає за потрібною URL-адресою виклику. Шлюз може обслуговувати HTTP RPC за одним шляхом і оновлення до WebSocket — за іншим.

| Клієнт | Призначення | Вибір транспорту |
| --- | --- | --- |
| `createClient` / `NetronClient` | Незалежний від фреймворку RPC до одного бекенду | `http` за замовчуванням або явно вказаний `websocket` |
| `HttpClient` | HTTP RPC з автентифікацією або власним проміжним ПЗ | HTTP |
| `WebSocketClient` | Бінарний RPC, завдання, ініційовані сервером, і події перепідключення | WebSocket |
| `createMultiBackendClient` | Кілька бекендів з окремими кінцевими точками та політиками | Налаштування `http` або `websocket` для кожного бекенду |
| `NetronReactClient` | React-запити, мутації та підписки на події | `http`, `websocket` або специфічний для React режим `auto` |

## HTTP {#http}

Передайте абсолютну базову URL-адресу. Браузерний клієнт додає `/netron/invoke` і надсилає JSON POST-запит. HTTP-метод `connect()` ініціалізує клієнт локально. Щоб перевірити доступність сервісу, викличте дозволену операцію читання або його пробу готовності.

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

`signal` — це локальний стан керування, який ніколи не входить до мережевого корисного навантаження. Скасування відхиляє виклик із причиною `signal.reason`. Кінцевий термін виклику починається **до проміжного ПЗ `PRE_REQUEST`** (проміжне ПЗ може скоротити `ctx.request.timeout`, але не може перезапустити чи подовжити таймер) і охоплює `PRE_REQUEST`, виявлення WebSocket-сервісів, спроби транспорту, затримку перед повтором (backoff), декодування тіла відповіді та проміжне ПЗ `POST_RESPONSE`. Відповідь, заголовки якої надійшли до завершення терміну дії, все одно може завершитися з тайм-аутом під час читання її тіла. Виклик `disconnect()` на `HttpClient` або закриття/відключення `WebSocketClient` перериває всі активні виклики та виклики в черзі, щоб вони ніколи не відновилися через нове з'єднання. Скасування та завершення кінцевого терміну не запускають мережеву повторну спробу або оновлення автентифікації. Переривання з боку ініціатора не відкочує операцію, яку сервер уже прийняв.

Мережеві повторні спроби вимагають **обидва** параметри: `http.retry: true` у клієнта та `idempotent: true` у виклику. Друга опція — це твердження викликача щодо операції, а не ключ ідемпотентності чи гарантія дедуплікації на сервері. Не вказуйте її для операції запису лише тому, що розірване з'єднання не повернуло відповіді. Використовуйте доменний ідентифікатор операції із серверною семантикою повторного відтворення, коли запис потрібно повторити. Прямий HTTP-клієнт не виводить цю властивість із назви методу.

Для фіксованої кінцевої точки RPC використовуйте `http.redirect` у `createClient` або передайте `redirect: 'error'` безпосередньо в `HttpClient`. Тоді Fetch відхилить перенаправлення до повторного надсилання запиту на іншу адресу. Це захищає тіла публікацій та власні заголовки облікових даних. За наявності кількох бекендів задайте `http.redirect` на тому бекенді, якому потрібна ця політика. Якщо опцію не вказано, зберігається стандартна поведінка Fetch щодо перенаправлень.

Хуки запитів сервісу передають далі сигнал скасування запиту. Розмонтування компонента не скасовує мутацію автоматично: її результат на сервері може бути вже зафіксованим.

### Формат обміну HTTP {#http-wire-format}

Прямий браузерний транспорт надсилає JSON на `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Успішна відповідь містить той самий `id`, `success: true` і `data`. Невдалий виклик містить `success: false` і структурований `error`. Titan також може відхилити запит до допуску в RPC із помилкою HTTP-транспорту. Клієнт розрізняє таку відмову й успішну RPC-обгортку. Невідповідний ID, пошкоджена обгортка або помилка HTTP, що несе успішну відповідь RPC, відхиляються. Корисне навантаження застосунку все одно потребує власних схем валідації під час виконання; тип повернення TypeScript не може перевірити байти, отримані мережею.

## WebSocket {#websocket}

Використовуйте URL-адресу бінарного WebSocket-слухача Netron. Дочекайтеся завершення `connect()` перед виконанням викликів. Він очікує на рукостискання Netron. Використовуйте прямий клієнт для подій з'єднання, виявлення сервісів або обробників завдань, ініційованих сервером.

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

Виявлення сервісів визначає мережевий ідентифікатор визначення сервісу (definition ID) на підключеному сервері. Воно вмикається явно (opt-in). Вмикайте його лише для довіреної кінцевої точки. Як альтернативу, передайте відому мапу `serviceDefinitions`. Реєструйте іменоване завдання, ініційоване сервером, через `socket.onTask(name, handler)`, коли цього вимагає контракт сервісу. `discoverServices()` об'єднує одночасні пошуки з автоматичним виявленням під час `invoke()`, тоді як `clearDiscoveredDefinitions()` і перепідключення завершують очікувані пошуки (запізнілі відповіді відхиляються з `ConnectionError`). Якщо виклик натрапляє на помилку застарілого визначення, `WebSocketClient` очищає кешований `defId` і виконує автоматичне повторне виявлення + повторну спробу в межах того самого виклику **лише коли `options.idempotent === true`**; неідемпотентні виклики інвалідують кешоване визначення і повторно викидають помилку.

`isConnected()` стає `true`, а подія `'connect'` генерується лише після завершення рукостискання Netron. Слухачі сокета прив'язуються суворо до поточного екземпляра сокета, тому зворотні виклики чи відповіді на завдання від застарілого/закритого сокета ігноруються.

### Поведінка перепідключення {#reconnect-behaviour}

Автоматичне перепідключення увімкнене за замовчуванням. Базовий інтервал повторної спроби становить 1 000 мс, а стандартний ліміт спроб — `Infinity`. Звичайні повторні спроби використовують експоненціальний backoff із джитером, обмежений 30 секундами за базового інтервалу за замовчуванням. Перезапуск сервера, оголошений кодом закриття 1012, отримує початкову затримку з джитером у 1–3 секунди. Подія `reconnecting` надає фактичну затримку. Вичерпання скінченного ліміту переводить стан у `failed` і генерує `reconnect-failed`. Явний виклик `disconnect()` зупиняє цикл перепідключення.

Закритий сокет відхиляє свої незавершені виклики. Для перерваної операції запису перевірте її зафіксований результат перед повторним надсиланням. Для подій менеджер підписок React повторно реєструє підписані імена після перепідключення. Відновлюйте події, пропущені під час простою, за допомогою курсора сервісу або свіжого знімка.

Класи прямих клієнтів також можна імпортувати окремо з `@omnitron-dev/netron-browser/client/http` і `@omnitron-dev/netron-browser/client/websocket`.

### Вибір лідера WebSocket між вкладками {#multi-tab-leader-election}

Щоб підтримувати один спільний WebSocket на профіль браузера між кількома відкритими вкладками, використовуйте `createLeaderElection` із `@omnitron-dev/netron-browser` (працює на базі `createWebLocksAdapter` і `createBroadcastChannelAdapter`, або адаптерів `ILeaderLock` / `ILeaderChannel`, які можна підставити в тестах; викидає `LeaderElectionUnavailableError`, коли недоступні ані Web Locks, ані BroadcastChannel):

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

Коли вкладка-лідер закривається або викликає `dispose()`, браузер звільняє Web Lock і автоматично підвищує наступну вкладку в черзі.

## Вибір транспорту в React {#react-transport-selection}

Використовуйте `transport: 'http'` для API лише на основі HTTP, включно з React-застосунком за HTTP-шлюзом. Використовуйте `'websocket'` для сервісу лише на основі WebSocket.

`NetronReactClient` за замовчуванням використовує `'auto'`. Без браузерного `window` він обирає HTTP. У браузері він спочатку відкриває WebSocket, чекає на рукостискання, а потім ініціалізує HTTP з тією самою налаштованою URL-адресою. Виклики надають перевагу підключеному WebSocket і можуть використовувати ініціалізований HTTP-клієнт, поки сокет недоступний. Якщо початкове підключення WebSocket завершується помилкою, `connect()` відхиляється до ініціалізації HTTP. Для цього режиму передайте абсолютну базу HTTP(S), яка обслуговує як оновлення до WebSocket, так і шлях HTTP RPC. Для окремих кінцевих точок налаштуйте кожен бекенд явно.

## Стан з'єднання та метрики {#connection-state-and-metrics}

Прямі браузерні клієнти надають `getState()` і `getMetrics()`. Стани з'єднання: `disconnected`, `connecting`, `connected`, `reconnecting` і `failed`. React-компонент усередині `NetronProvider` може зчитувати `state`, `error` і `reconnect` із `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ці лічильники належать конкретному клієнту. `avgLatency` є необов'язковим і вимірюється в мілісекундах. Використовуйте кеш запитів або [гнучкий HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), коли окремі операції читання потребують кешування або дедуплікації.

## Дивіться також {#see-also}

- [Клієнти HTTP та WebSocket](./browser.md)
- [Автентифікація та транспорт файлів cookie](./auth.md)
- [Підписки в React](./react.md)
- [Маршрутизація між кількома бекендами](./multi-backend.md)
