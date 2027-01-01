---
sidebar_position: 5
id: "zh/titan/netron/streaming"
slug: "/zh/docs/titan/netron/streaming"
title: "流式传输"
description: "AsyncIterable 方法、服务端推送与背压控制。"
locale: "zh"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# 流式传输 {#streaming}

Netron 支持服务端流式方法。在服务端，你可以编写一个 `async *` 生成器（或直接返回一个 `NetronReadableStream`）。当方法返回一个异步生成器且调用方为远程对端时，服务存根（service stub）会用 `NetronWritableStream` 包装该生成器并建立管道传输（`stream.pipeFrom(generator)`），随后通过网络返回一个 `StreamReference`（即 `ServiceStub.call` 中的 `isAsyncGenerator` 分支）。接收端则会把另一半重建为 `NetronReadableStream`（即 `RemotePeer.handlePacket` 中的 `TYPE_STREAM`）。

这些流原语基于 **`readable-stream` 包**（用户态的 Node.js 流实现）构建，而非 WHATWG Web Streams API 或原生异步可迭代对象：`NetronReadableStream extends Readable` 和 `NetronWritableStream extends Writable`，两者均处于 `objectMode`（位于 `netron/streams/readable-stream.ts` 和 `netron/streams/writable-stream.ts`；`@omnitron-dev/titan/netron` 还导出了 `isNetronStream(value)` 类型守卫）。由于接收到的流是 `Readable`，你既可以通过流事件（`.on('data')` / `.on('end')`）来消费它，也可以使用 `for await`——`Readable` 本身就是异步可迭代的。为简洁起见，下文示例均采用 `for await`。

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

流式传输需要 WebSocket、TCP 或 Unix 传输层。HTTP 传输层不会打开流式通道——相反，它会在发送响应前**将 `async *` 生成器收集为一个数组**（即 `netron/transport/http/server.ts` 中的 `collectAsyncGeneratorValues`）。收集数量受 `maxAsyncGeneratorItems` 限制（这是一个服务端选项，默认值为 `10000`，对应常量 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）。当生成器超出该限制时，服务端会抛出错误码为 `PAYLOAD_TOO_LARGE` 的 `TitanError`（同样出自该方法）；其他（非 `TitanError`）迭代失败则会返回目前已收集到的部分结果，而不是让整个请求失败。因此，通过 HTTP 你获得的是有界批量结果，而非实时流——若需真正的流式传输，请使用 WS/TCP/Unix，或者改用分页。

## 定义流式方法 {#defining-a-streaming-method}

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

该方法是一个异步生成器（`async *`）。每次 `yield` 都会成为一个发送给客户端的值。

## 消费流 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

只要服务端持续 `yield`，`for await` 循环就会一直运行。当服务端的生成器返回时，循环结束；如果服务端抛出异常，循环也会抛出异常。

## 背压控制 {#backpressure}

这里的背压（backpressure）是真实生效的。生产者被包装在 `NetronWritableStream` 中，使用标准的 `write()` → `await once('drain')` 循环；由于 `sendPacket` 对流数据包也会等待套接字发送回调（已在 T#43 中修复），生产者能够切实感知到底层套接字的拥塞，使 `async *` 生成器有效地暂停在 `yield` 处。

不过，系统确实存在有界缓冲区：可读端的乱序重排队列与暂停读取队列同时受**双上限**约束——`10,000` 个数据包（`MAX_BUFFER_SIZE`）和 `16 MiB`（`DEFAULT_MAX_PACKET_SIZE`），一旦超过任一限制就会以背压错误**销毁该流**；当读取方恢复需求时，会在 `_read()` 中恢复排空消费。重复或重传的数据包会被忽略且不会重置超时截止时间，无效索引、非末尾分片的 `null` 载荷或不一致的终止信号均会被拒绝。即使对于 `isLive: true` 的流，缺帧间隔仍受 `streamTimeout` 约束（连续的实时流依然可以无限期空闲，且后续数据包无法延长更早缺帧的截止时间）。如果仍有缺失或未送达的帧，`close()` 和 `forceClose()` 会以 `streamClosed` 错误销毁流；当数据块先于 RPC 结果到达时，`StreamReference.to` 会复用已有的预接收器（eager receiver）。此外，每个对端还设有流数量上限，因此溢出属于受控的失败模式，而非不可能发生。

这意味着慢速客户端可能会拖慢快速生产者。如果你需要在生产者端主动排空或限流（例如生产者是一个可能溢出的队列），请实现显式的丢弃或断开连接逻辑：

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

## 取消机制 {#cancellation}

在网络传输层面上，取消通知是**单向的**，方向至关重要。

**生产者 → 消费者**方向的通道是打通的。`NetronReadableStreamOptions` 和 `NetronWritableStreamOptions` 都接受可选的 `signal?: AbortSignal`（若信号已中止则会抛出异常）。当服务端的 `NetronWritableStream` 正常结束（`end()`）时，它会发送一个流结束（EOS）最终分块；当它被 `destroy()` 或中止时，会发送一个显式的 `TYPE_STREAM_CLOSE` 数据包（`NetronWritableStream.finalizing`），同时 `pipeFrom` 会立即取消处于阻塞状态的 `iterator.next()` 与 `'drain'` 等待——调用 `source.destroy()` 或 `iterator.return()` 而不会被卡住的数据源阻塞清理流程——与此同时，消费端的可读流会强制关闭（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。这两种结束方式互斥：优雅结束使用 EOS 分块，销毁则使用关闭数据包（`writable-stream.ts` 中的 `finalizing` 守卫可防止同时发出两者）。

**消费者 → 生产者**方向则*并未*打通。接收到的流是 `NetronReadableStream`，其 `destroy()`（`NetronReadableStream.destroy`）仅在本地进行清理——它**不会**向生产者回传任何数据包。没有任何代码路径能让已中断或已销毁的可读流去通知上游的可写流。因此，客户端从 `for await` 循环中正常 `break` 退出**不会**通知服务端：生成器仍会继续被拉取，直到下一次 `sendStreamChunk` 向已失效的套接字写入失败（或连接断开），此时 `pipeFrom` 才会捕获错误并销毁可写流。不要指望客户端 `break` 能触发及时的服务端清理——应将此类清理视为由写入失败驱动的最终行为，而非即时行为。

由于在写入端失败（或连接断开）时生成器确实会退出并展开执行，因此务必在 `finally` 块中释放资源：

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

若需确定性的取消机制，请在服务上为客户端提供显式的“unsubscribe”/“stop”方法，而不要依赖迭代器的清理逻辑。

## 断线重连 {#reconnection}

WebSocket 会自动重连（可通过客户端进行配置）。在重连后，**流不会自动恢复**——客户端必须重新订阅。这是刻意设计的：服务端无法得知客户端在断线期间遗漏了哪些数据。

若需要可恢复的流，你的服务契约应当接受一个检查点（checkpoint）参数：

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

客户端传入最后一次收到的 ID 即可恢复订阅：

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

## 双向流式传输 {#bidirectional-streaming}

Netron 没有提供单方法的*双工（duplex）*语法糖——单个方法不会直接返回一个双向通道。但实现全双工所需的原语都已具备：`NetronWritableStream` 负责**客户端 → 服务端**的流式传输，且流（可读流或可写流）可以**作为方法参数传递**——Netron 会将其序列化为流引用，并在对端重建为一个活跃的流。

因此，对于全双工协议（如协同编辑、多人游戏），可以通过组合单向流来实现：返回一个服务端 → 客户端的流，和/或将一个客户端 → 服务端的流作为参数传入。

## 性能特征 {#performance}

每个流都包含以下开销：

- 一条持久连接（WS / TCP / Unix）。
- 一个每流独立的消息关联 ID（correlation ID）。
- 双方各自维护的一个异步迭代器。

每次 yield 的开销与一次一元调用（unary call）相同——即 msgpack 编码加上一次写入。整体吞吐量受限于底层传输层。

## 反模式 {#anti-patterns}

- **返回琐碎小值的流。** 每次 yield 只返回一个字符串的流是极大的浪费——单条消息的协议开销会超过有效载荷本身。请尽可能将多个值批量打包为数组后再发送。
- **不使用 `finally` 释放资源。** 每个流在取消时都必须清理资源。遗漏清理会导致资源泄漏，并在多次重连后不断累积。
- **使用无界缓冲区。** 不要在没有背压控制的情况下缓存大量数据。请直接从源迭代器 yield，让传输层来施加背压。
- **在轮询即可满足的场景中使用流。** 一个每 30 秒才 yield 一次的流本质上只是带有更多状态的轮询。这类场景请改用定时器调用一元方法。
