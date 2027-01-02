---
sidebar_position: 5
id: "uk/titan/netron/streaming"
slug: "/uk/docs/titan/netron/streaming"
title: "Потокова передача"
description: "Методи AsyncIterable, серверний push, зворотний тиск."
locale: "uk"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Потокова передача {#streaming}

Netron підтримує методи серверної потокової передачі. На сервері ви пишете генератор `async *` (або безпосередньо повертаєте `NetronReadableStream`). Коли метод повертає асинхронний генератор і викликач є віддаленим, заглушка сервісу обгортає генератор у `NetronWritableStream` та передає його в канал (`stream.pipeFrom(generator)`), повертаючи через мережу `StreamReference` (гілка `isAsyncGenerator` у `ServiceStub.call`). Отримувач на іншому боці відновлює другу половину як `NetronReadableStream` (`TYPE_STREAM` у `RemotePeer.handlePacket`).

Потокові примітиви побудовані на **пакеті `readable-stream`** (реалізації потоків Node.js у просторі користувача), а не на WHATWG Web Streams API і не на нативних асинхронних ітерованих об'єктах: `NetronReadableStream extends Readable` та `NetronWritableStream extends Writable`, обидва в режимі `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` також експортує захисник типу `isNetronStream(value)`). Оскільки отриманий потік є `Readable`, ви можете споживати його або за допомогою подій потоку (`.on('data')` / `.on('end')`), або через `for await` — `Readable` є асинхронно ітерованим. Для стислості в прикладах нижче використовується `for await`.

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

Потокова передача вимагає транспорту WebSocket, TCP або Unix. HTTP-транспорт не відкриває потоковий канал — натомість перед надсиланням відповіді він **збирає генератор `async *` у масив** (`collectAsyncGeneratorValues` у `netron/transport/http/server.ts`). Збирання обмежене параметром `maxAsyncGeneratorItems` (опція сервера, за замовчуванням `10000`, константа `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Коли генератор перевищує цей ліміт, сервер викидає `TitanError` із кодом `PAYLOAD_TOO_LARGE` (з того ж методу); інші помилки ітерації (не `TitanError`) повертають зібрані до цього моменту часткові результати, а не завершують увесь запит помилкою. Отже, через HTTP ви отримуєте обмежений пакет даних, а не живий потік — для справжньої потокової передачі використовуйте WS/TCP/Unix або застосовуйте пагінацію.

## Визначення методу потокової передачі {#defining-a-streaming-method}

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

Метод є асинхронним генератором (`async *`). Кожен `yield` стає значенням, яке надсилається клієнту.

## Споживання потоку {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

Цикл `for await` виконується доти, доки сервер видає значення через `yield`. Коли генератор сервера повертає керування (`return`), цикл завершується. Якщо сервер викидає виняток, цикл також викидає виняток.

## Зворотний тиск {#backpressure}

Зворотний тиск є реальним. Виробник обгорнутий у `NetronWritableStream`, який використовує стандартний цикл `write()` → `await once('drain')`; оскільки `sendPacket` також очікує на зворотний виклик надсилання сокета для потокових пакетів (виправлено в T#43), виробник відчуває реальну перевантаженість сокета, і генератор `async *` фактично призупиняється на `yield`.

Проте *існують* обмежені буфери: черга впорядкування та призупиненого читача на боці читання обмежена **одночасно** `10,000` пакетами (`MAX_BUFFER_SIZE`) та `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), що **знищує потік** з помилкою зворотного тиску в разі перевищення будь-якого з лімітів, і відновлює спорожнення в `_read()`, коли попит читача повертається. Дублікати або повторно передані пакети ігноруються без скидання дедлайнів, а некоректні індекси, порожні (`null`) нефінальні корисні навантаження або неузгоджене завершення відхиляються. `streamTimeout` застосовується до пропусків відсутніх кадрів навіть для потоків із `isLive: true` (неперервні живі потоки все одно можуть простоювати необмежено довго, а пізніші пакети не можуть подовжити дедлайн ранішого відсутнього кадру). `closeStream()` спорожнює послідовні буферизовані пакети та знищує потік із `streamClosed`, якщо в проміжку бракує кадрів, тоді як `forceClose()` знищує потік із `streamClosed`, якщо залишилися будь-які недоставлені буферизовані кадри; а `StreamReference.to` повторно використовує наявний завчасний отримувач, коли фрагменти надходять раніше за результат RPC. Також існують обмеження на кількість потоків на одного учасника (peer), тож переповнення є обробленим режимом відмови, а не неможливістю.

Це означає, що повільний клієнт може сповільнити швидкого виробника. Якщо вам потрібне спорожнення на боці виробника (наприклад, виробник — це черга, яка може переповнитися), реалізуйте явну логіку відкидання або відключення:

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

Скасування є **однонаправленим на рівні мережевого протоколу**, і напрямок має значення.

Напрямок **виробник → споживач** підключений. І `NetronReadableStreamOptions`, і `NetronWritableStreamOptions` приймають необов'язковий `signal?: AbortSignal` (який викидає помилку, якщо вже скасований). Коли серверний `NetronWritableStream` завершується (`end()`), він надсилає фінальний фрагмент кінця потоку; коли його знищують (`destroy()`) або скасовують через сигнал, він надсилає явний пакет `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), а `pipeFrom` негайно скасовує заблоковані очікування `iterator.next()` і `'drain'` — викликаючи `source.destroy()` або `iterator.return()`, не блокуючи завершення на завислому джерелі, — тоді як потік читання споживача примусово закривається (`TYPE_STREAM_CLOSE` у `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Ці два варіанти є взаємовиключними — коректне завершення використовує фрагмент EOS, а знищення використовує пакет закриття (запобіжник `finalizing` у `writable-stream.ts` не допускає надсилання обох).

Напрямок **споживач → виробник** *не* підключений. Отриманий потік є `NetronReadableStream`, і його `destroy()` (`NetronReadableStream.destroy`) виконує завершення лише локально — він **не** надсилає жодного пакета назад до виробника. Не існує шляху виконання коду, за яким зламаний/знищений потік читання сповіщає потік запису вище за потоком. Тому чистий клієнтський `break` із циклу `for await` **не** сигналізує серверу: генератор продовжує опитуватися, доки наступний запис `sendStreamChunk` не зазнає невдачі на мертвому сокеті (або доки не розірветься з'єднання), після чого `pipeFrom` перехоплює помилку та знищує потік запису. Не покладайтеся на миттєве завершення на боці сервера після клієнтського `break` — розглядайте завершення як відкладене, спричинене невдалим записом, а не негайне.

Оскільки генератор *дійсно* розгортається, коли сторона запису зазнає невдачі (або з'єднання розривається), завжди звільняйте ресурси у блоці `finally`:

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

Для детермінованого скасування надайте клієнту явний метод «unsubscribe»/«stop» у сервісі замість того, щоб покладатися на завершення ітератора.

## Повторне підключення {#reconnection}

WebSocket перепідключається автоматично (налаштовується через клієнт). Під час повторного підключення **потоки не відновлюються** — клієнт повинен підписатися повторно. Це зроблено навмисно: сервер не може знати, що саме пропустив клієнт.

Для потоків із можливістю відновлення ваш контракт повинен приймати контрольну точку:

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

Клієнт передає останній побачений ідентифікатор для відновлення:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    const stream = await orders.watchAll(lastSeen);
    for await (const order of stream) {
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

Немає синтаксичного цукру *дуплексу* в одному методі — метод не повертає один двосторонній канал. Проте примітиви для повного дуплексу існують: `NetronWritableStream` передає дані в напрямку **клієнт→сервер**, а потік (для читання чи запису) можна **передати як аргумент методу** — Netron серіалізує його як посилання на потік і відновлює живий потік на протилежному боці.

Тому для повнодуплексних протоколів (спільне редагування, багатокористувацькі ігри) ви комбінуєте однонаправлені потоки: повертаєте потік сервер→клієнт і/або передаєте потік клієнт→сервер як аргумент.

## Продуктивність {#performance}

Кожен потік має:

- Постійне з'єднання (WS / TCP / Unix).
- Індивідуальний для потоку ідентифікатор кореляції повідомлень.
- Асинхронний ітератор з кожного боку.

Вартість кожного `yield` така сама, як і унарного виклику — кодування msgpack + запис. Пропускна здатність обмежена транспортом.

## Антипатерни {#anti-patterns}

- **Повернення потоку тривіальних значень.** Потік рядків, по одному на кожен `yield`, є марнотратним — накладні витрати на кожне повідомлення перевищують корисне навантаження. За можливості групуйте значення в масиви.
- **Відсутність `finally` для звільнення ресурсів.** Кожен потік повинен очищувати ресурси при скасуванні. Ігнорування цього призводить до витоків, які накопичуються під час повторних підключень.
- **Необмежені буфери.** Не буферизуйте значення без зворотного тиску. Видавайте дані безпосередньо з вихідного ітератора та дозвольте транспорту застосовувати зворотний тиск.
- **Потокова передача там, де достатньо опитування (polling).** Потік, який видає значення кожні 30 секунд, — це просто опитування з більшою кількістю стану. Використовуйте унарний метод, який викликається за таймером.
