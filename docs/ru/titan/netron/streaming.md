---
sidebar_position: 5
id: "ru/titan/netron/streaming"
slug: "/ru/docs/titan/netron/streaming"
title: "Потоковая передача"
description: "Методы с AsyncIterable, отправка данных с сервера и обратное давление (backpressure)."
locale: "ru"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Потоковая передача {#streaming}

Netron поддерживает методы с потоковой передачей от сервера. На сервере вы пишете генератор `async *` (или напрямую возвращаете `NetronReadableStream`). Когда метод возвращает асинхронный генератор и вызывающая сторона является удалённой, заглушка сервиса оборачивает генератор в `NetronWritableStream` и перенаправляет его (`stream.pipeFrom(generator)`), возвращая по сети `StreamReference` (ветка `isAsyncGenerator` в `ServiceStub.call`). Принимающий узел воссоздаёт вторую половину канала в виде `NetronReadableStream` (`TYPE_STREAM` в `RemotePeer.handlePacket`).

Потоковые примитивы построены на **пакете `readable-stream`** (пользовательской реализации потоков Node.js), а не на WHATWG Web Streams API и не на нативных асинхронных итерируемых объектах: `NetronReadableStream extends Readable` и `NetronWritableStream extends Writable`, оба работают в режиме `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; пакет `@omnitron-dev/titan/netron` также экспортирует защитную функцию `isNetronStream(value)`). Поскольку полученный поток представляет собой `Readable`, читать его можно как через события потока (`.on('data')` / `.on('end')`), так и с помощью `for await` — объект `Readable` поддерживает асинхронную итерацию. В примерах ниже для краткости используется `for await`.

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

Для потоковой передачи требуется транспорт WebSocket, TCP или Unix. Транспорт HTTP не открывает потоковый канал — вместо этого он **собирает значения генератора `async *` в массив** перед отправкой ответа (`collectAsyncGeneratorValues` в `netron/transport/http/server.ts`). Сбор ограничен параметром `maxAsyncGeneratorItems` (опция сервера, по умолчанию `10000`, константа `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Если генератор превышает этот предел, сервер выбрасывает `TitanError` с кодом `PAYLOAD_TOO_LARGE` (из того же метода); при других ошибках итерации (не `TitanError`) вместо провала всего запроса возвращаются уже собранные к этому моменту частичные результаты. Таким образом, по HTTP вы получаете ограниченный пакет данных, а не живой поток — для настоящей потоковой передачи используйте WS/TCP/Unix либо пагинацию.

## Определение потокового метода {#defining-a-streaming-method}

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

Метод представляет собой асинхронный генератор (`async *`). Каждый `yield` отправляет очередное значение клиенту.

## Чтение потока {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Цикл `for await` выполняется, пока сервер передаёт значения через `yield`. Когда генератор сервера завершается, цикл заканчивается. Если на сервере возникает исключение, оно пробрасывается из цикла.

## Обратное давление (backpressure) {#backpressure}

Обратное давление здесь реальное. Источник данных оборачивается в `NetronWritableStream`, который использует стандартный цикл `write()` → `await once('drain')`; поскольку `sendPacket` ожидает обратного вызова отправки сокета и для потоковых пакетов (исправлено в T#43), производитель напрямую ощущает перегрузку сокета, а генератор `async *` фактически приостанавливается на `yield`.

Тем не менее ограниченные буферы *присутствуют*: принимающая сторона хранит буфер переупорядочивания (`MAX_BUFFER_SIZE`, 10 000 фрагментов) и при его переполнении **уничтожает поток** с ошибкой обратного давления; также действуют лимиты на количество потоков на один узел. Поэтому переполнение — это обрабатываемый сценарий отказа, а не невозможная ситуация.

Это означает, что медленный клиент способен замедлить быстрый источник данных. Если вам требуется разгрузка на стороне производителя (например, источником служит очередь, которая может переполниться), реализуйте явную логику отбрасывания сообщений или отключения:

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

## Отмена {#cancellation}

Отмена **на уровне сети однонаправленная**, и направление имеет значение.

Направление **производитель → потребитель** поддерживается по сети. Когда серверный `NetronWritableStream` завершается (`end()`), он отправляет финальный фрагмент конца потока; при вызове `destroy()` он отправляет явный пакет `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), на который поток чтения потребителя реагирует принудительным закрытием (`TYPE_STREAM_CLOSE` в `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Эти два сценария взаимоисключающие: штатное завершение использует фрагмент EOS, а уничтожение — пакет закрытия (защита `finalizing` в `writable-stream.ts` не допускает отправки обоих).

Направление **потребитель → производитель** по сети *не* передаётся. Полученный поток — это `NetronReadableStream`, и его метод `destroy()` (`NetronReadableStream.destroy`) закрывает поток только локально — он **не** отправляет никаких пакетов обратно производителю. В коде нет пути, по которому сломанный или уничтоженный поток чтения уведомлял бы поток записи на передающей стороне. Поэтому обычный выход клиента из цикла `for await` через `break` **не** подаёт сигнал серверу: генератор продолжает опрашиваться, пока следующая запись `sendStreamChunk` не завершится ошибкой на закрытом сокете (или пока не оборвётся подключение), после чего `pipeFrom` перехватит ошибку и уничтожит поток записи. Не рассчитывайте на мгновенное завершение работы на сервере после клиентского `break` — рассматривайте это завершение как отложенное, происходящее при неудачной записи, а не немедленное.

Поскольку при сбое записи или разрыве сетевого канала генератор *всё же* завершает работу, обязательно выполняйте очистку ресурсов в блоке `finally`:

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

Для детерминированной отмены добавьте в сервис явный метод отписки или остановки (например, "unsubscribe"/"stop") для клиента, вместо того чтобы полагаться на завершение итератора.

## Переподключение {#reconnection}

WebSocket переподключается автоматически (настраивается на стороне клиента). При переподключении **потоки не возобновляются** — клиент должен подписаться заново. Это сделано намеренно: сервер не может знать, какие данные клиент пропустил.

Чтобы сделать потоки возобновляемыми, ваш контракт должен принимать контрольную точку:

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

Чтобы возобновить чтение, клиент передаёт последний полученный идентификатор:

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

## Двунаправленная потоковая передача {#bidirectional-streaming}

Синтаксического сахара для *дуплексного* метода нет — один метод не возвращает единый двусторонний канал. Однако примитивы для полноценного дуплекса есть: `NetronWritableStream` передаёт поток в направлении **клиент→сервер**, а любой поток (для чтения или записи) можно **передать в качестве аргумента метода** — Netron сериализует его как ссылку на поток и воссоздаёт живой поток на противоположной стороне.

Таким образом, для полнодуплексных протоколов (совместное редактирование, многопользовательские игры) вы комбинируете однонаправленные потоки: возвращаете поток сервер→клиент и/или передаёте поток клиент→сервер в аргументе.

## Производительность {#performance}

У каждого потока есть:

- Постоянное подключение (WS / TCP / Unix).
- Идентификатор корреляции сообщений для конкретного потока.
- Асинхронный итератор с каждой стороны.

Накладные расходы на один шаг yield такие же, как у унарного вызова — кодирование msgpack и запись. Пропускная способность ограничена транспортом.

## Антипаттерны {#anti-patterns}

- **Возврат потока тривиальных значений.** Поток строк, по одной на каждый yield, расточителен — накладные расходы на каждое сообщение превышают полезную нагрузку. По возможности объединяйте данные в массивы.
- **Отсутствие `finally` для освобождения ресурсов.** Каждый поток должен очищать ресурсы при отмене. Если об этом забыть, возникнут утечки, которые будут накапливаться при переподключениях.
- **Неограниченные буферы.** Не буферизуйте значения без учёта обратного давления. Возвращайте значения напрямую через yield из исходного итератора и позвольте транспорту применять обратное давление.
- **Потоковая передача там, где достаточно опроса (polling).** Поток, выдающий значения каждые 30 секунд, — это тот же периодический опрос, только с лишним состоянием. В таких случаях используйте унарный метод, вызываемый по таймеру.
