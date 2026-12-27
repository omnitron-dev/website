---
sidebar_position: 5
id: "uk/titan/netron/streaming"
slug: "/uk/docs/titan/netron/streaming"
title: "Потокова передача"
description: "Методи AsyncIterable, серверний push, зворотний тиск."
locale: "uk"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Потокова передача {#streaming}

Netron підтримує методи із серверною потоковою передачею. На сервері ви пишете
генератор `async *` (або повертаєте `NetronReadableStream` напряму). Коли
метод повертає асинхронний генератор і викликач є віддаленим, заглушка сервісу
обгортає генератор у `NetronWritableStream` і спрямовує його через канал
(`stream.pipeFrom(generator)`), повертаючи мережею `StreamReference`
(гілка `isAsyncGenerator` у `ServiceStub.call`). Приймальний вузол відновлює
іншу половину як `NetronReadableStream` (`TYPE_STREAM` у `RemotePeer.handlePacket`).

Потокові примітиви побудовані на базі **пакета `readable-stream`**
(користувацька реалізація потоків Node.js), а не на WHATWG Web
Streams API чи нативних асинхронних ітерабельних об'єктах: `NetronReadableStream
extends Readable` та `NetronWritableStream extends Writable`, обидва в
режимі `objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`). Оскільки отриманий потік є екземпляром
`Readable`, ви можете споживати його або за допомогою подій потоку
(`.on('data')` / `.on('end')`), або через `for await` — `Readable` є
асинхронно ітерабельним. У прикладах нижче для стислості використано `for await`.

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

Потокова передача потребує транспорту WebSocket, TCP або Unix. Транспорт HTTP
не відкриває потоковий канал — натомість він **збирає генератор
`async *` у масив** перед надсиланням відповіді
(`collectAsyncGeneratorValues` у `netron/transport/http/server.ts`).
Збирання обмежене параметром `maxAsyncGeneratorItems` (опція сервера,
за замовчуванням `10000`, константа `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Коли генератор перевищує цей
ліміт, сервер викидає `TitanError` із кодом `PAYLOAD_TOO_LARGE`
(із того ж методу); інші помилки ітерації (що не є `TitanError`) повертають
часткові результати, зібрані до цього моменту, замість завершення всього
запиту помилкою. Отже, через HTTP ви отримуєте обмежений пакет даних, а не живий потік — використовуйте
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

Метод є асинхронним генератором (`async *`). Кожен `yield` стає
значенням, яке надсилається клієнту.

## Споживання потоку {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Цикл `for await` виконується доти, доки сервер видає значення. Коли
генератор сервера завершується, цикл закінчується. Якщо сервер викидає виняток,
цикл також викидає його.

## Зворотний тиск {#backpressure}

Зворотний тиск працює по-справжньому. Постачальник даних обгорнутий у `NetronWritableStream`,
який використовує стандартний цикл `write()` → `await once('drain')`; оскільки
`sendPacket` також очікує зворотного виклику надсилання через сокет для потокових пакетів
(виправлено в T#43), постачальник відчуває реальне перевантаження сокета, і
генератор `async *` фактично призупиняється на `yield`.

Утім, *існують* обмежені буфери: сторона читання зберігає
буфер перевпорядкування (`MAX_BUFFER_SIZE`, 10 000 фрагментів) і **знищує
потік** із помилкою зворотного тиску в разі переповнення, а також діють
обмеження на кількість потоків для кожного вузла. Тож переповнення — це оброблений режим відмови, а не
неможливість.

Це означає, що повільний клієнт може сповільнити швидкого постачальника. Якщо вам потрібне
вивільнення (draining) на боці постачальника (наприклад, постачальником є черга, яка
може переповнитися), реалізуйте явну логіку відкидання елементів або роз'єднання:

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

Скасування в мережі є **однонапрямним**, і напрямок має значення.

Напрямок **постачальник → споживач** підтримується на рівні протоколу. Коли серверний
`NetronWritableStream` завершується (`end()`), він надсилає фінальний фрагмент
кінця потоку (EOS); коли викликається `destroy()`, він надсилає явний
пакет `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`),
і потік читання споживача реагує примусовим закриттям
(`TYPE_STREAM_CLOSE` у `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Обидва
варіанти взаємовиключні — коректне завершення використовує фрагмент EOS, а знищення
використовує пакет закриття (запобіжник `finalizing` у `writable-stream.ts`
не допускає надсилання обох).

Напрямок **споживач → постачальник** *не* підтримується на рівні протоколу. Отриманий
потік є `NetronReadableStream`, і його метод `destroy()`
(`NetronReadableStream.destroy`) лише очищає ресурси локально — він
**не** надсилає жодного пакета назад постачальнику. Не існує шляху виконання, за якого
зламаний або знищений потік читання сповіщає потік запису вище за потоком. Тому чистий
вихід клієнта через `break` із циклу `for await` **не** сигналізує
серверу: генератор продовжує опитуватися до наступного запису
`sendStreamChunk`, який зазнає невдачі на мертвому сокеті (або при
розриві з'єднання), після чого `pipeFrom` перехоплює помилку й
знищує потік запису. Не покладайтеся на миттєве вивільнення ресурсів на боці сервера після
клієнтського `break` — розглядайте завершення як відкладене, спричинене невдалим
записом, а не негайне.

Оскільки генератор *таки* розгортається назад, коли сторона запису зазнає невдачі (або
з'єднання розривається), завжди звільняйте ресурси в блоці `finally`:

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
метод відписки або зупинки у сервісі замість того, щоб покладатися на
завершення ітератора.

## Повторне підключення {#reconnection}

WebSocket підключається повторно автоматично (налаштовується через клієнт). При
повторному підключенні **потоки не відновлюються** — клієнт повинен підписатися знову.
Це зроблено навмисно: сервер не може знати, що саме пропустив клієнт.

Для відновлюваних потоків ваш контракт має приймати контрольну точку:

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

## Двонапрямна потокова передача {#bidirectional-streaming}

Немає синтаксичного цукру для *дуплексного* одиночного методу — метод не повертає один
двосторонній канал. Проте примітиви для повного дуплексу існують:
`NetronWritableStream` передає дані в напрямку **клієнт→сервер**, а потік
(для читання чи запису) можна **передати як аргумент методу** —
Netron серіалізує його як посилання на потік і відновлює живий потік
на іншій стороні.

Тому для повнодуплексних протоколів (спільне редагування, багатокористувацькі
ігри) ви комбінуєте однонапрямні потоки: повертаєте потік сервер→клієнт
і/або передаєте потік клієнт→сервер як аргумент.

## Продуктивність {#performance}

Кожен потік має:

- Постійне з'єднання (WS / TCP / Unix).
- Індивідуальний кореляційний ідентифікатор повідомлення для потоку.
- Асинхронний ітератор на кожній стороні.

Вартість кожного виданого елемента така ж, як і для унарного виклику — кодування msgpack +
запис. Пропускна здатність обмежена транспортом.

## Антипатерни {#anti-patterns}

- **Повернення потоку тривіальних значень.** Потік рядків,
  по одному на видачу, є марнотратним — накладні витрати на кожне повідомлення перевищують
  корисне навантаження. Групуйте дані в масиви, де це можливо.
- **Відсутність `finally` для звільнення ресурсів.** Кожен потік повинен прибирати за собою
  при скасуванні. Забування цього спричиняє витоки ресурсів, які накопичуються під час
  повторних підключень.
- **Необмежені буфери.** Не буферизуйте значення без зворотного тиску.
  Видавайте значення напряму з вихідного ітератора і дозвольте транспорту
  застосовувати зворотний тиск.
- **Потокова передача там, де вистачило б опитування.** Потік, який видає значення
  кожні 30 секунд, — це просто опитування з більшим обсягом стану. Використовуйте унарний
  метод, який викликається за таймером.
