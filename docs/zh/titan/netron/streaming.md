---
sidebar_position: 5
id: "zh/titan/netron/streaming"
slug: "/zh/docs/titan/netron/streaming"
title: "流式传输"
description: "AsyncIterable 方法、服务端推送与背压控制。"
locale: "zh"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# 流式传输 {#streaming}

Netron 支持服务端流式方法。在服务端，你可以编写一个 `async *` 生成器（或者直接返回一个 `NetronReadableStream`）。当方法返回异步生成器且调用方位于远端时，服务存根（service stub）会将该生成器包装在 `NetronWritableStream` 中并执行管道传输（`stream.pipeFrom(generator)`），通过网络返回一个 `StreamReference`（即 `ServiceStub.call` 中的 `isAsyncGenerator` 分支）。接收端对等节点则将另一半重建为 `NetronReadableStream`（即 `RemotePeer.handlePacket` 中的 `TYPE_STREAM`）。

这些流原语构建在 **`readable-stream` 包**（Node.js 流的用户态实现）之上，而非 WHATWG Web Streams API 或原生异步可迭代对象：`NetronReadableStream extends Readable` 与 `NetronWritableStream extends Writable` 均运行于 `objectMode`（参见 `netron/streams/readable-stream.ts` 和 `netron/streams/writable-stream.ts`；`@omnitron-dev/titan/netron` 还导出了 `isNetronStream(value)` 类型守卫）。由于接收到的流是一个 `Readable`，你既可以通过流事件（`.on('data')` / `.on('end')`）消费它，也可以使用 `for await`——因为 `Readable` 本身就是异步可迭代的。为简洁起见，下文示例均采用 `for await`。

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

流式传输需要基于 WebSocket、TCP 或 Unix 传输层。HTTP 传输层不会打开流式通道——相反，它会在发送响应前**将 `async *` 生成器收集为一个数组**（`netron/transport/http/server.ts` 中的 `collectAsyncGeneratorValues`）。收集数量受 `maxAsyncGeneratorItems` 限制（服务端配置项，默认值为 `10000`，对应常量 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）。当生成器产出的条目超过该上限时，服务端会抛出错误码为 `PAYLOAD_TOO_LARGE` 的 `TitanError`（同样出自该方法）；其他（非 `TitanError`）迭代失败会返回截至目前已收集到的部分结果，而不是让整个请求失败。因此，通过 HTTP 你拿到的是有界的批处理结果，而非实时流——如需真正的流式传输，请使用 WS/TCP/Unix，或改用分页。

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

只要服务端持续 yield，`for await` 循环就会一直运行。当服务端的生成器返回时，循环结束；如果服务端抛出异常，循环也会抛出异常。

## 背压 {#backpressure}

这里的背压是真实生效的。生产者被包装在 `NetronWritableStream` 中，使用标准的 `write()` → `await once('drain')` 循环；由于 `sendPacket` 对流数据包同样会等待 socket 发送回调（已在 T#43 中修复），生产者能够真实感知到 socket 拥塞，从而使 `async *` 生成器在 `yield` 处有效暂停。

不过，内部*确实*存在有界缓冲区：可读端维护了一个重排序缓冲区（`MAX_BUFFER_SIZE`，容量为 10 000 个数据块），一旦溢出就会伴随背压错误**销毁该流**；此外还存在单对等节点的流数量上限。因此，溢出属于可处理的失败模式，而非不可能发生的情况。

这意味着慢速客户端会拖慢快速生产者。如果你需要在生产者端主动泄压（例如生产者是一个可能溢出的队列），请自行实现显式的丢弃或断连逻辑：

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

## 取消 {#cancellation}

在线路传输层面上，取消是**单向的**，而且方向至关重要。

**生产者 → 消费者**方向已经接通。当服务端的 `NetronWritableStream` 正常结束（`end()`）时，会发送一个流结束（EOS）尾块；当它被 `destroy()` 时，会显式发送一个 `TYPE_STREAM_CLOSE` 数据包（`NetronWritableStream.finalizing`），而消费者的可读流会响应并强制关闭（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。这两种方式互斥——优雅结束使用 EOS 尾块，销毁则使用关闭数据包（`writable-stream.ts` 中的 `finalizing` 保护逻辑可防止同时触发两者）。

**消费者 → 生产者**方向则*未*接通。接收到的流是 `NetronReadableStream`，其 `destroy()`（`NetronReadableStream.destroy`）仅在本地进行清理——**不会**向生产者发送任何数据包。代码路径中不存在“已损坏/已销毁的可读流通知上游可写流”的机制。因此，客户端从 `for await` 循环中干净地 `break` 跳出，**不会**立即通知服务端：生成器仍会继续被拉取，直到下一次 `sendStreamChunk` 向已失效的 socket 写入失败（或连接断开），此时 `pipeFrom` 才会捕获该错误并销毁可写流。不要指望客户端 `break` 能触发及时的服务端清理——应将清理视为由写入失败驱动的最终行为，而非即时行为。

由于写入端失败（或连接断开）时生成器*确实*会展开退出，请务必在 `finally` 中释放资源：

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

如果需要确定性的取消，请在服务上为客户端提供一个显式的“unsubscribe”/“stop”方法，而不是依赖迭代器清理。

## 重连 {#reconnection}

WebSocket 会自动重连（可通过客户端配置）。重连后，**流不会自动恢复**——客户端必须重新订阅。这是有意为之：服务端无法得知客户端错过了哪些数据。

如果需要可恢复的流，你的契约应当接收一个检查点（checkpoint）：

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

客户端传入最后一次看到的 ID 来恢复接收：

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

## 双向流 {#bidirectional-streaming}

不存在单方法的*全双工（duplex）*语法糖——单个方法不会直接返回一个双向通道。但实现全双工的原语已经具备：`NetronWritableStream` 支持**客户端→服务端**流式传输，并且流（可读或可写）可以**作为方法参数传递**——Netron 会将其序列化为流引用，并在对端重建为一个活跃的流。

因此，对于全双工协议（如协同编辑、多人游戏），你可以组合使用单向流：返回一个服务端→客户端流，以及/或者将一个客户端→服务端流作为参数传入。

## 性能 {#performance}

每个流都包含：

- 一条持久连接（WS / TCP / Unix）。
- 一个每流独立的消息关联 ID。
- 两端各一个异步迭代器。

每次 yield 的开销与一次一元调用（unary call）相同——即 msgpack 编码加写入。吞吐量受限于底层传输通道。

## 反模式 {#anti-patterns}

- **返回琐碎值的流。** 每次只 yield 一个字符串的流非常浪费——单条消息的开销超过了载荷本身。应尽可能打包成数组批量发送。
- **不使用 `finally` 释放资源。** 每个流在取消时都必须清理资源。遗漏清理会导致资源泄漏，并在多次重连后不断累积。
- **无界缓冲区。** 不要在没有背压的情况下缓冲数据。直接从源迭代器 yield，让传输层施加背压。
- **在适合轮询的场景强行使用流。** 每 30 秒才 yield 一次的流本质上就是轮询，还平白增加了状态维护成本。此时应改用定时器定期调用一元方法。
