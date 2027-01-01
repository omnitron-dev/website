---
sidebar_position: 5
id: "uk/titan/netron/streaming"
slug: "/uk/docs/titan/netron/streaming"
title: "Потокова передача"
description: "Методи AsyncIterable, серверна потокова передача (server-push), зворотний тиск."
locale: "uk"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Потокова передача {#streaming}

Netron підтримує методи серверної потокової передачі. На сервері ви пишете
генератор `async *` (або повертаєте `NetronReadableStream` безпосередньо). Коли
метод повертає асинхронний генератор, а викликач є віддаленим,
заглушка сервісу (stub) обгортає генератор у `NetronWritableStream` і перенаправляє
його (`stream.pipeFrom(generator)`), повертаючи через мережу `StreamReference`
(гілка `isAsyncGenerator` у `ServiceStub.call`). Приймальний вузол відновлює
іншу половину як `NetronReadableStream` (`TYPE_STREAM` у `RemotePeer.handlePacket`).

Потокові примітиви побудовані на основі **пакета `readable-stream`**
(користувацької реалізації потоків Node.js), а не WHATWG Web Streams API
чи нативних асинхронних ітерабельних об'єктів: `NetronReadableStream
extends Readable` та `NetronWritableStream extends Writable`, обидва в режимі
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` також експортує
перевірку типу `isNetronStream(value)`). Оскільки отриманий потік є
екземпляром `Readable`, ви можете споживати його як через події потоку
(`.on('data')` / `.on('end')`), так і за допомогою `for await` — адже `Readable` є
асинхронно ітерабельним. У наведених нижче прикладах для стислості використовується `for await`.

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Transport (WS/TCP/Unix)
  participant S as Server (async generator)

  C->>T: queryInterface + call watchAll()
  T->>S: open stream
  loop while server yields
    S-->>T: yield event
    T-->>C: chunk
    C->>C: process
  end
  alt client stops reading
    C->>C: destroy received stream (no upstream signal)
    Note over S: server unwinds only when its<br/>next write to the socket fails
    S->>S: finally { release resources }
  else server done
    S-->>T: close
    T-->>C: end of stream
  end
```

Потокова передача потребує транспорту WebSocket, TCP або Unix. HTTP-транспорт
не відкриває потоковий канал — натомість він **збирає генератор
`async *` у масив** перед надсиланням відповіді
(`collectAsyncGeneratorValues` у `netron/transport/http/server.ts`).
Збирання обмежене параметром `maxAsyncGeneratorItems` (опція сервера,
за замовчуванням `10000`, константа `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Коли генератор перевищує це
обмеження, сервер викидає `TitanError` із кодом `PAYLOAD_TOO_LARGE`
(з того самого методу); інші помилки ітерації (окрім `TitanError`) повертають
часткові результати, зібрані на цей момент, замість того, щоб завершувати помилкою весь
запит. Отже, через HTTP ви отримуєте обмежений пакет даних, а не живий потік — використовуйте
WS/TCP/Unix для справжньої потокової передачі або застосовуйте пагінацію.

## Визначення потокового методу {#defining-a-streaming-method}

```typescript
@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async *watchAll(): AsyncIterable<Order> {
    for await (const event of this.queue.subscribe('orders.*')) {
      yield event.order;
    }
  }
}
```

Метод є асинхронним генератором (`async *`). Кожен виклик `yield` стає
значенням, що надсилається клієнту.

## Споживання потоку {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Цикл `for await` виконується доти, доки сервер генерує значення через `yield`. Коли
генератор сервера завершується (`return`), цикл завершується. Якщо на сервері виникає виняток,
цикл також викидає помилку.

## Зворотний тиск {#backpressure}

Зворотний тиск (backpressure) працює по-справжньому. Постачальник даних обгорнутий у `NetronWritableStream`,
який використовує стандартний цикл `write()` → `await once('drain')`; оскільки
`sendPacket` очікує на зворотний виклик надсилання через сокет також і для потокових пакетів
(виправлено в T#43), постачальник відчуває реальне перевантаження сокета, і
генератор `async *` фактично призупиняється на `yield`.

Проте існують *обмежені* буфери: черга перевпорядкування та призупиненого читача
на боці читання обмежена **одночасно** `10,000` пакетами (`MAX_BUFFER_SIZE`)
та `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), що **знищує потік** із помилкою
зворотного тиску в разі перевищення будь-якого з лімітів, і відновлює спорожнення буфера в `_read()`,
коли попит із боку читача повертається. Дубльовані або повторно передані пакети ігноруються
без скидання дедлайнів, а некоректні індекси, порожні (`null`) нефінальні корисні навантаження або
непослідовне завершення відхиляються. `streamTimeout` застосовується до
прогалин із відсутніми кадрами навіть для потоків із `isLive: true` (безперервні живі потоки все ще можуть
простоювати нескінченно, а пізніші пакети не можуть подовжити дедлайн для ранішого відсутнього кадру).
`close()` та `forceClose()` знищують потік із помилкою `streamClosed`,
якщо кадри все ще відсутні або не доставлені, а `StreamReference.to` повторно використовує
наявний попередньо ініціалізований приймач, коли фрагменти надходять раніше за результат RPC. Також діють
обмеження на кількість потоків на один вузол, тому переповнення є керованим сценарієм збою, а не
неможливою ситуацією.

Це означає, що повільний клієнт може сповільнити швидкого постачальника. Якщо вам потрібне
розвантаження на боці постачальника (наприклад, коли постачальником є черга, яка
може переповнитися), реалізуйте явну логіку відкидання елементів або розриву з'єднання:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  for await (const event of this.queue.subscribe('orders.*')) {
    if (this.queue.depth() > 10_000) {
      // Disconnect slow client; let them reconnect with a checkpoint.
      throw Errors.unavailable('client too slow; reconnect with cursor');
    }
    yield event.order;
  }
}
```

## Скасування {#cancellation}

Скасування на мережевому рівні є **однонаправленим**, і напрямок має значення.

Напрямок **постачальник → споживач** підтримується на рівні протоколу. І `NetronReadableStreamOptions`,
і `NetronWritableStreamOptions` приймають необов'язковий параметр `signal?: AbortSignal`
(викидаючи помилку, якщо сигнал уже скасовано). Коли серверний `NetronWritableStream` завершується
(`end()`), він надсилає фінальний фрагмент кінця потоку (EOS); коли його знищують (`destroy()`) або
переривають, він надсилає явний пакет `TYPE_STREAM_CLOSE`
(`NetronWritableStream.finalizing`), а `pipeFrom` негайно скасовує заблоковані
очікування `iterator.next()` і `'drain'` — викликаючи `source.destroy()`
або `iterator.return()` без блокування завершення на завислому джерелі — тоді як
потік читання споживача примусово закривається (`TYPE_STREAM_CLOSE` у
`RemotePeer.handlePacket` → `stream.forceClose(reason)`). Ці два шляхи є взаємовиключними —
коректне завершення використовує фрагмент EOS, а знищення використовує пакет закриття
(запобіжник `finalizing` у `writable-stream.ts` не допускає надсилання обох).

Напрямок **споживач → постачальник** *не* підтримується на рівні протоколу. Отриманий
потік є екземпляром `NetronReadableStream`, і його метод `destroy()`
(`NetronReadableStream.destroy`) виконує очищення лише локально — він
**не** надсилає жодного пакета назад до постачальника. Немає жодного шляху виконання, за якого
зламаний або знищений потік читання сповіщав би потік запису на протилежному боці. Тому звичайний
вихід клієнта `break` із циклу `for await` **не** сигналізує
серверу: генератор продовжує опитуватися, доки наступний
запис `sendStreamChunk` не завершиться помилкою через розірваний сокет (або доки
з'єднання не обірветься), і саме в цей момент `pipeFrom` перехоплює помилку та
знищує потік запису. Не покладайтеся на миттєве завершення роботи на сервері після
клієнтського `break` — розглядайте це завершення як відкладене, спричинене невдалим
записом, а не негайне.

Оскільки генератор *дійсно* розгортається назад, коли бік запису зазнає збою (або
обривається з'єднання), завжди звільняйте ресурси в блоці `finally`:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  const sub = this.queue.subscribe('orders.*');
  try {
    for await (const event of sub) {
      yield event.order;
    }
  } finally {
    await sub.unsubscribe();          // runs when the generator unwinds
  }
}
```

Для детермінованого скасування надайте клієнту явний
метод «unsubscribe»/«stop» у сервісі замість того, щоб покладатися на
завершення ітератора.

## Повторне підключення {#reconnection}

WebSocket виконує повторне підключення автоматично (налаштовується через клієнт). Під час
повторного підключення **потоки не відновлюються** — клієнт повинен підписатися повторно.
Це зроблено навмисно: сервер не може знати, які саме дані клієнт пропустив.

Для потоків із підтримкою відновлення ваш контракт має приймати контрольну точку (checkpoint):

```typescript
@Public()
async *watchAll(since?: string): AsyncIterable<Order> {
  // Replay from `since`, then live-tail.
  if (since) {
    for await (const o of this.repo.findAfter(since)) yield o;
  }
  for await (const event of this.queue.subscribe('orders.*')) {
    yield event.order;
  }
}
```

Клієнт передає останній отриманий ідентифікатор для відновлення:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    for await (const order of orders.watchAll(lastSeen)) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## Двонаправлена потокова передача {#bidirectional-streaming}

Окремого синтаксичного цукру для *дуплексних* методів немає — метод не повертає єдиний
двосторонній канал. Проте примітиви для повноцінного дуплексу існують:
`NetronWritableStream` передає потік **від клієнта до сервера**, а потік
(для читання чи для запису) можна **передати як аргумент методу** —
Netron серіалізує його як посилання на потік і відновлює живий потік
на протилежному боці.

Тому для повнодуплексних протоколів (спільне редагування, багатокористувацькі
ігри) ви комбінуєте однонаправлені потоки: повертаєте потік сервер→клієнт
і/або передаєте потік клієнт→сервер як аргумент.

## Продуктивність {#performance}

Кожен потік має:

- Постійне з'єднання (WS / TCP / Unix).
- Індивідуальний ідентифікатор кореляції повідомлень для потоку.
- Асинхронний ітератор із кожного боку.

Витрати на кожен `yield` такі самі, як і на унарний виклик — кодування msgpack +
запис. Пропускна здатність обмежена можливостями транспорту.

## Антипатерни {#anti-patterns}

- **Повернення потоку тривіальних значень.** Потік рядків,
  по одному на кожен `yield`, є марнотратним — накладні витрати на кожне повідомлення перевищують
  користь навантаження. За можливості групуйте значення в масиви.
- **Відсутність `finally` для звільнення ресурсів.** Кожен потік повинен очищувати ресурси
  під час скасування. Нехтування цим спричиняє витоки, які накопичуються після
  повторних підключень.
- **Необмежені буфери.** Не буферизуйте значення без зворотного тиску.
  Передавайте значення через `yield` безпосередньо з вихідного ітератора і дозволяйте транспорту
  застосовувати зворотний тиск.
- **Потокова передача там, де достатньо опитування (polling).** Потік, який видає значення
  раз на 30 секунд, — це просто опитування з більшою кількістю стану. Використовуйте унарний
  метод, що викликається за таймером.
