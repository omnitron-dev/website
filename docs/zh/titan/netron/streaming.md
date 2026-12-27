---
sidebar_position: 5
id: "zh/titan/netron/streaming"
slug: "/zh/docs/titan/netron/streaming"
title: "流式传输"
description: "AsyncIterable 方法、服务端推送与背压机制。"
locale: "zh"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# 流式传输 {#streaming}

Netron 支持服务端流式方法。在服务端，你可以编写一个 `async *` 生成器（或直接返回一个 `NetronReadableStream`）。当方法返回异步生成器且调用方位于远端时，服务存根（service stub）会用 `NetronWritableStream` 包装该生成器并建立管道（`stream.pipeFrom(generator)`），随后通过网络返回一个 `StreamReference`（对应 `ServiceStub.call` 中的 `isAsyncGenerator` 分支）。接收端对等体（peer）会将另一半重建为 `NetronReadableStream`（对应 `RemotePeer.handlePacket` 中的 `TYPE_STREAM`）。

流原语基于 **`readable-stream` 包**（用户态的 Node.js 流实现）构建，而非 WHATWG Web Streams API 或原生异步可迭代对象：`NetronReadableStream extends Readable` 和 `NetronWritableStream extends Writable`，两者均处于 `objectMode`（见 `netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`）。由于接收到的流是一个 `Readable`，你既可以通过流事件（`.on('data')` / `.on('end')`）消费它，也可以使用 `for await`——`Readable` 本身就是异步可迭代的。为简洁起见，下文示例统一使用 `for await`。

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

流式传输需要 WebSocket、TCP 或 Unix 传输层。HTTP 传输层不会打开流式通道——相反，它会在发送响应前**将 `async *` 生成器收集为一个数组**（见 `netron/transport/http/server.ts` 中的 `collectAsyncGeneratorValues`）。收集数量受 `maxAsyncGeneratorItems` 限制（这是一个服务端选项，默认值为 `10000`，对应常量 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）。当生成器超出该上限时，服务端会抛出错误码为 `PAYLOAD_TOO_LARGE` 的 `TitanError`（由同一方法抛出）；其他（非 `TitanError`）迭代失败则会返回目前已收集到的部分结果，而不会导致整个请求失败。因此，通过 HTTP 你得到的是一个有界批次，而非实时流——如需真正的流式传输，请使用 WS/TCP/Unix，或改用分页。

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

只要服务端持续 yield，`for await` 循环就会继续执行。当服务端的生成器返回时，循环结束。如果服务端抛出异常，循环也会抛出异常。

## 背压 {#backpressure}

背压机制是真实生效的。生产者被包装在 `NetronWritableStream` 中，使用标准的 `write()` → `await once('drain')` 循环；由于 `sendPacket` 在发送流数据包时同样会等待底层 socket 发送回调完成（已在 T#43 中修复），生产者能够感知到真实的 socket 拥塞，从而使 `async *` 生成器在 `yield` 处有效暂停。

不过，系统中*确实*存在有界缓冲区：可读端维护了一个重排缓冲区（`MAX_BUFFER_SIZE`，10,000 个数据块），如果发生溢出，它会以背压错误**销毁该流**；此外，每个对等体还设有并发流数量上限。因此，溢出是一种受控的失败模式，而非不可能发生。

这意味着慢速客户端会拖慢快速生产者。如果你需要生产者侧的泄压处理（例如生产者是一个可能溢出的队列），请实现显式的丢弃或断开连接逻辑：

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

取消在**网络协议层面上是单向的**，且方向至关重要。

**生产者 → 消费者**方向是连通的。当服务端的 `NetronWritableStream` 正常完成（`end()`）时，会发送一个流结束（EOS）最终数据块；当它被 `destroy()` 时，会发送一个显式的 `TYPE_STREAM_CLOSE` 数据包（`NetronWritableStream.finalizing`），而消费端的可读流会据此强制关闭（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。这两种方式互斥——优雅结束使用 EOS 数据块，销毁则使用关闭数据包（`writable-stream.ts` 中的 `finalizing` 守卫逻辑确保不会同时发出两者）。

**消费者 → 生产者**方向则*未*连通。接收到的流是 `NetronReadableStream`，其 `destroy()`（`NetronReadableStream.destroy`）仅在本地进行清理拆解——它**不会**向生产者发送任何数据包。代码路径中不存在损坏/已销毁的可读流通知上游可写流的机制。因此，客户端在 `for await` 循环中执行常规 `break` 并**不会**通知服务端：生成器仍会继续被拉取，直到下一次 `sendStreamChunk` 写入失效的 socket 失败（或连接断开），此时 `pipeFrom` 才会捕获错误并销毁可写流。不要依赖客户端 `break` 来触发及时的服务端清理——应将清理视为最终一致的、由写入失败驱动的过程，而非即时发生。

由于在写入端失败（或连接断开）时生成器*确实*会展开退出，因此务必在 `finally` 块中释放资源：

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

若需要确定性的取消行为，请在服务上为客户端提供显式的“unsubscribe”/“stop”方法，而不要依赖迭代器析构。

## 重连 {#reconnection}

WebSocket 会自动重连（可通过客户端配置）。重连后，**流不会自动恢复**——客户端必须重新订阅。这是有意为之的设计：服务端无法得知客户端在断线期间错过了哪些数据。

对于可恢复的流，你的契约接口应当接受一个检查点（checkpoint）参数：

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

客户端传入最后一次收到的 ID 以从断点恢复：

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

Netron 没有单方法的 *duplex* 语法糖——单个方法不会直接返回一条双向通道。但实现全双工的原语是完备的：`NetronWritableStream` 负责**客户端 → 服务端**的流式传输，并且流（可读或可写）都可以**作为方法参数传递**——Netron 会将其序列化为流引用，并在远端重建为一个实时流。

因此，对于全双工协议（如协同编辑、多人游戏），你可以组合使用单向流：返回一个服务端 → 客户端流，和/或将客户端 → 服务端流作为参数传入。

## 性能 {#performance}

每条流都包含：

- 一条持久连接（WS / TCP / Unix）。
- 一个按流分配的消息关联 ID（correlation ID）。
- 每一侧各一个异步迭代器。

每次 yield 的开销与一次一元调用（unary call）相同——即 msgpack 编码加写入操作。吞吐量受限于底层传输通道。

## 反模式 {#anti-patterns}

- **返回由零碎值组成的流。** 每次 yield 只发送一个字符串的流非常浪费——每条消息的协议开销会超过有效载荷本身。尽量将多个值打包成数组后再发送。
- **不使用 `finally` 释放资源。** 每条流都必须在取消时完成清理。遗漏清理会导致资源泄漏，并在多次重连后不断累积。
- **无界缓冲区。** 不要在没有背压的情况下缓冲数据。直接从源迭代器 yield，让传输层来施加背压。
- **在轮询即可满足的场景使用流。** 一个每 30 秒才 yield 一次的流本质上就是轮询，还平添了额外的状态管理。此时应使用定时器调用一元方法。
