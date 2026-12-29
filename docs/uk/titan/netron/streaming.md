---
sidebar_position: 5
id: "uk/titan/netron/streaming"
slug: "/uk/docs/titan/netron/streaming"
title: "Потокова передача"
description: "Методи AsyncIterable, серверний push, зворотний тиск (backpressure)."
locale: "uk"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Потокова передача {#streaming}

Netron підтримує методи із серверною потоковою передачею. На сервері ви пишете
генератор `async *` (або повертаєте `NetronReadableStream` напряму). Коли
метод повертає асинхронний генератор і викликач є віддаленим, заглушка сервісу
(service stub) обгортає генератор у `NetronWritableStream` і підключає його
через канал (`stream.pipeFrom(generator)`), повертаючи `StreamReference` по
мережі (гілка `isAsyncGenerator` у `ServiceStub.call`). Приймаючий вузол
відновлює інший кінець потоку як `NetronReadableStream` (`TYPE_STREAM` у
`RemotePeer.handlePacket`).

Потокові примітиви побудовано на основі **пакета `readable-stream`**
(користувацька реалізація потоків Node.js), а не WHATWG Web Streams API і не
нативних асинхронних ітераторів: `NetronReadableStream
extends Readable` і `NetronWritableStream extends Writable`, обидва в режимі
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` також експортує
захист типу `isNetronStream(value)`). Оскільки отриманий потік є `Readable`,
ви можете споживати його як за допомогою подій потоку
(`.on('data')` / `.on('end')`), так і через `for await` — `Readable` є
асинхронно ітерованим. У наведених нижче прикладах для стислості використовується `for await`.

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
не відкриває потоковий канал — натомість він **збирає генератор `async *` у масив**
перед надсиланням відповіді (`collectAsyncGeneratorValues` у `netron/transport/http/server.ts`).
Збирання обмежене параметром `maxAsyncGeneratorItems` (опція сервера, за
замовчуванням `10000`, константа `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Коли
генератор перевищує це обмеження, сервер викидає `TitanError` із кодом
`PAYLOAD_TOO_LARGE` (із того самого методу); інші помилки ітерації (не `TitanError`)
повертають часткові результати, зібрані до цього моменту, замість того, щоб
переривати весь запит помилкою. Отже, через HTTP ви отримуєте обмежений пакет
даних, а не живий потік — використовуйте WS/TCP/Unix для справжньої потокової
передачі або застосовуйте пагінацію.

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

Метод є асинхронним генератором (`async *`). Кожен `yield` стає значенням,
що надсилається клієнту.

## Споживання потоку {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Цикл `for await` виконується доти, доки сервер передає значення через `yield`.
Коли генератор на сервері завершує роботу (`return`), цикл завершується. Якщо
сервер викидає виняток, цикл викидає виняток.

## Зворотний тиск (backpressure) {#backpressure}

Зворотний тиск є реальним. Виробник обгортається у `NetronWritableStream`,
який використовує стандартний цикл `write()` → `await once('drain')`; оскільки
`sendPacket` також очікує зворотний виклик надсилання сокетом для пакетів потоку
(виправлено в T#43), виробник відчуває справжнє перевантаження сокета, і
генератор `async *` фактично призупиняється на `yield`.

Проте *існують* обмежені буфери: сторона читання зберігає буфер переупорядкування
(`MAX_BUFFER_SIZE`, 10 000 фрагментів) і **знищує потік** з помилкою зворотного
тиску в разі його переповнення; також діють обмеження на кількість потоків на
одного вузла-співрозмовника (peer). Отже, переповнення — це оброблений режим
відмови, а не неможливість.

Це означає, що повільний клієнт може сповільнити швидкого виробника. Якщо вам
потрібне спорожнення буфера на боці виробника (наприклад, коли виробником є черга,
яка може переповнитися), реалізуйте явну логіку відкидання елементів або
розриву з'єднання:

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

Скасування на рівні мережі є **однонаправленим**, і напрямок має значення.

Напрямок **виробник → споживач** підключено. Коли серверний `NetronWritableStream`
завершується (`end()`), він надсилає фінальний фрагмент кінця потоку (EOS); коли
він знищується через `destroy()`, він надсилає явний пакет `TYPE_STREAM_CLOSE`
(`NetronWritableStream.finalizing`), і потік читання споживача реагує примусовим
закриттям (`TYPE_STREAM_CLOSE` у `RemotePeer.handlePacket` → `stream.forceClose(reason)`).
Ці два варіанти взаємно виключні — коректне завершення використовує фрагмент EOS,
а знищення використовує пакет закриття (захист `finalizing` у `writable-stream.ts`
запобігає надсиланню обох).

Напрямок **споживач → виробник** *не* підключено. Отриманий потік є
`NetronReadableStream`, і його `destroy()` (`NetronReadableStream.destroy`)
виконує очищення лише локально — він **не** надсилає жодного пакета назад до
виробника. Немає жодного шляху виконання коду, у якому розірваний/знищений
потік читання сповіщає потік запису вище за потоком. Тому чистий вихід клієнта
через `break` із циклу `for await` **не** сигналізує серверу: генератор
продовжує опитуватися, доки наступний запис `sendStreamChunk` не завершиться
помилкою через закритий сокет (або не обірветься з'єднання), після чого
`pipeFrom` перехоплює помилку та знищує потік запису. Не покладайтеся на
миттєве завершення роботи на сервері після `break` клієнта — розглядайте
завершення як відкладене, спричинене невдалим записом, а не негайне.

Оскільки генератор *дійсно* розкручується, коли сторона запису зазнає невдачі
(або з'єднання обривається), завжди звільняйте ресурси у блоці `finally`:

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

Для детермінованого скасування надайте клієнту явний метод «відписатися» / «зупинити»
(`unsubscribe`/`stop`) у сервісі замість того, щоб покладатися на завершення ітератора.

## Повторне підключення {#reconnection}

WebSocket перепідключається автоматично (налаштовується через клієнт). Під час
повторного підключення **потоки не відновлюються** — клієнт має підписатися знову.
Це зроблено навмисно: сервер не може знати, що саме клієнт пропустив.

Для відновлюваних потоків ваш контракт має приймати контрольну точку (checkpoint):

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

Окремого синтаксичного цукру для *дуплексного* методу немає — метод не повертає
один двосторонній канал. Проте примітиви для повного дуплексу існують:
`NetronWritableStream` передає потік у напрямку **клієнт → сервер**, а потік
(для читання або для запису) можна **передати як аргумент методу** — Netron
серіалізує його як посилання на потік і відновлює живий потік на іншому боці.

Тому для повнодуплексних протоколів (спільне редагування, багатокористувацькі ігри)
ви комбінуєте однонаправлені потоки: повертаєте потік сервер → клієнт та/або
передаєте потік клієнт → сервер як аргумент.

## Продуктивність {#performance}

Кожен потік має:

- Постійне з'єднання (WS / TCP / Unix).
- Індивідуальний ідентифікатор кореляції повідомлень для потоку.
- Асинхронний ітератор із кожного боку.

Вартість кожного `yield` така сама, як і в унарного виклику — кодування msgpack
плюс запис. Пропускна здатність обмежена транспортом.

## Антипатерни {#anti-patterns}

- **Повернення потоку тривіальних значень.** Потік рядків по одному на кожен
  `yield` є марнотратним — накладні витрати на кожне повідомлення перевищують
  корисне навантаження. За можливості групуйте значення в масиви.
- **Відсутність `finally` для звільнення ресурсів.** Кожен потік повинен
  виконувати очищення при скасуванні. Забування про це призводить до витоків,
  які накопичуються при повторних підключеннях.
- **Необмежені буфери.** Не буферизуйте значення без зворотного тиску.
  Передавайте значення через `yield` безпосередньо з вихідного ітератора та
  дозвольте транспорту застосовувати зворотний тиск.
- **Потокова передача там, де достатньо опитування (polling).** Потік, який
  передає значення через `yield` кожні 30 секунд, — це звичайне опитування,
  але з більшим обсягом стану. Використовуйте унарний метод, що викликається
  за таймером.
