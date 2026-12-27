---
sidebar_position: 5
id: "ru/titan/netron/streaming"
slug: "/ru/docs/titan/netron/streaming"
title: "Потоковая передача"
description: "Методы AsyncIterable, отправка данных сервером (server-push), обратное давление."
locale: "ru"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Потоковая передача {#streaming}

Netron поддерживает методы потоковой передачи со стороны сервера. На сервере вы пишете генератор `async *` (или напрямую возвращаете `NetronReadableStream`). Когда метод возвращает асинхронный генератор, а вызывающая сторона является удалённой, заглушка сервиса оборачивает генератор в `NetronWritableStream` и перенаправляет его в поток (`stream.pipeFrom(generator)`), передавая по сети `StreamReference` (ветка `isAsyncGenerator` в `ServiceStub.call`). Принимающий узел воссоздаёт вторую половину канала как `NetronReadableStream` (`TYPE_STREAM` в `RemotePeer.handlePacket`).

Потоковые примитивы построены на базе **пакета `readable-stream`** (пользовательской реализации потоков Node.js), а не на WHATWG Web Streams API и не на нативных асинхронных итерируемых объектах: `NetronReadableStream extends Readable` и `NetronWritableStream extends Writable`, оба работают в режиме `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`). Поскольку полученный поток является экземпляром `Readable`, его можно потреблять либо через события потока (`.on('data')` / `.on('end')`), либо с помощью `for await` — `Readable` поддерживает асинхронную итерацию. В примерах ниже для краткости используется `for await`.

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

Для потоковой передачи требуется транспорт WebSocket, TCP или Unix. Транспорт HTTP не открывает потоковый канал — вместо этого он **собирает значения генератора `async *` в массив** перед отправкой ответа (`collectAsyncGeneratorValues` в `netron/transport/http/server.ts`). Сбор ограничен параметром `maxAsyncGeneratorItems` (опция сервера, по умолчанию `10000`, константа `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Когда генератор превышает этот лимит, сервер выбрасывает `TitanError` с кодом `PAYLOAD_TOO_LARGE` (из того же метода); при других сбоях итерации (не `TitanError`) возвращаются частично собранные на данный момент результаты, а не завершается с ошибкой весь запрос. Таким образом, по HTTP вы получаете ограниченный пакет данных, а не живой поток — для настоящей потоковой передачи используйте WS/TCP/Unix либо пагинацию.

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

Метод представляет собой асинхронный генератор (`async *`). Каждый `yield` становится значением, отправляемым клиенту.

## Потребление потока {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Цикл `for await` выполняется, пока сервер отдаёт значения. Когда генератор на сервере завершается, цикл заканчивается. Если сервер выбрасывает исключение, оно выбрасывается и в цикле.

## Обратное давление {#backpressure}

Обратное давление работает по-настоящему. Производитель оборачивается в `NetronWritableStream`, который использует стандартный цикл `write()` → `await once('drain')`; поскольку `sendPacket` ожидает завершения колбэка отправки в сокет и для потоковых пакетов тоже (исправлено в T#43), производитель ощущает реальную перегрузку сокета, и генератор `async *` фактически приостанавливается на `yield`.

Однако ограниченные буферы *всё же есть*: принимающая (читающая) сторона хранит буфер переупорядочивания (`MAX_BUFFER_SIZE`, 10 000 фрагментов) и **уничтожает поток** с ошибкой обратного давления при его переполнении; кроме того, действуют ограничения на количество потоков на один узел. Так что переполнение — это обрабатываемый сбой, а не невозможная ситуация.

Это означает, что медленный клиент способен замедлить быстрого производителя. Если вам нужно освобождать буфер на стороне производителя (например, если производитель — это очередь, которая может переполниться), реализуйте явную логику отбрасывания данных или отключения клиента:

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

На уровне протокола отмена **однонаправленная**, и направление здесь имеет значение.

Направление **производитель → потребитель** реализовано. Когда серверный `NetronWritableStream` штатно завершается (`end()`), он отправляет финальный фрагмент конца потока (EOS); когда он уничтожается через `destroy()`, он отправляет явный пакет `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), и читающий поток потребителя реагирует принудительным закрытием (`TYPE_STREAM_CLOSE` в `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Эти два варианта взаимоисключающие: штатное завершение использует фрагмент EOS, а уничтожение — пакет закрытия (защитный флаг `finalizing` в `writable-stream.ts` предотвращает отправку обоих).

Направление **потребитель → производитель** *не* реализовано. Полученный поток — это `NetronReadableStream`, и его метод `destroy()` (`NetronReadableStream.destroy`) выполняет очистку только локально — он **не** отправляет производителю никакой пакет. Нет ни одного пути выполнения, при котором неисправный или уничтоженный читающий поток уведомлял бы записывающий поток на отправляющей стороне. Поэтому обычный выход клиента из цикла `for await` через `break` **не** посылает сигнал серверу: генератор продолжает опрашиваться, пока следующая запись `sendStreamChunk` не завершится ошибкой из-за закрытого сокета (или пока не разорвётся соединение), после чего `pipeFrom` перехватывает ошибку и уничтожает записывающий поток. Не рассчитывайте на немедленное освобождение ресурсов на сервере после клиентского `break` — считайте завершение отложенным и вызванным неудачной записью, а не мгновенным.

Поскольку генератор *всё-таки* завершает работу при сбое записи (или обрыве соединения), обязательно освобождайте ресурсы в блоке `finally`:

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

Для детерминированной отмены предоставьте клиенту в сервисе явный метод отписки/остановки («unsubscribe»/«stop»), вместо того чтобы полагаться на завершение итератора.

## Переподключение {#reconnection}

WebSocket переподключается автоматически (настраивается в клиенте). При переподключении **потоки не возобновляются** — клиент должен подписаться заново. Это сделано намеренно: сервер не может знать, что именно пропустил клиент.

Для возобновляемых потоков ваш контракт должен принимать контрольную точку (checkpoint):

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

Чтобы возобновить поток, клиент передаёт последний полученный идентификатор:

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

Синтаксического сахара для *дуплексного* обмена в рамках одного метода нет — метод не возвращает единый двусторонний канал. Но примитивы для полнодуплексного обмена существуют: `NetronWritableStream` передаёт данные в направлении **клиент→сервер**, а поток (читающий или записывающий) можно **передать в качестве аргумента метода** — Netron сериализует его как ссылку на поток и воссоздаёт живой поток на удалённой стороне.

Поэтому для полнодуплексных протоколов (совместного редактирования, многопользовательских игр) вы комбинируете однонаправленные потоки: возвращаете поток сервер→клиент и/или передаёте поток клиент→сервер в качестве аргумента.

## Производительность {#performance}

У каждого потока есть:

- постоянное соединение (WS / TCP / Unix);
- собственный идентификатор корреляции сообщений для потока;
- асинхронный итератор на каждой стороне.

Накладные расходы на каждый yield такие же, как у унарного вызова — кодирование msgpack + запись. Пропускная способность ограничена транспортом.

## Антипаттерны {#anti-patterns}

- **Возврат потока тривиальных значений.** Поток строк по одной на каждый yield расточителен — накладные расходы на сообщение превышают размер полезной нагрузки. По возможности группируйте значения в массивы.
- **Отсутствие `finally` для освобождения ресурсов.** Каждый поток обязан очищать ресурсы при отмене. Если забыть об этом, утечки будут накапливаться при переподключениях.
- **Неограниченные буферы.** Не буферизуйте значения без обратного давления. Отдавайте их напрямую из исходного итератора и позволяйте транспорту применять обратное давление.
- **Потоковая передача там, где достаточно опроса (polling).** Поток, который выдаёт значение раз в 30 секунд, — это тот же опрос, только с лишним состоянием. Используйте унарный метод, вызываемый по таймеру.
