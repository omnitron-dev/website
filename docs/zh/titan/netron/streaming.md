---
sidebar_position: 5
id: "zh/titan/netron/streaming"
slug: "/zh/docs/titan/netron/streaming"
title: "流式传输"
description: "AsyncIterable 方法、服务端推送与背压控制。"
locale: "zh"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# 流式传输 {#streaming}

Netron 支持服务端流式方法。在服务端，你可以编写一个
`async *` 生成器（或直接返回 `NetronReadableStream`）。当方法返回
异步生成器且调用方位于远端时，服务存根（service stub）会将其封装在
`NetronWritableStream` 中并进行管道传输（`stream.pipeFrom(generator)`），
然后在线路上返回一个 `StreamReference`（即 `ServiceStub.call` 中的
`isAsyncGenerator` 分支）。接收端节点则会将另一半重建为
`NetronReadableStream`（即 `RemotePeer.handlePacket` 中的 `TYPE_STREAM`）。

流原语基于 **`readable-stream` 包**（用户态的 Node.js 流实现）构建，
而非 WHATWG Web Streams API 或原生异步可迭代对象：`NetronReadableStream
extends Readable` 且 `NetronWritableStream extends Writable`，两者均处于
`objectMode`（`netron/streams/readable-stream.ts`、
`netron/streams/writable-stream.ts`；`@omnitron-dev/titan/netron` 还导出了
类型守卫 `isNetronStream(value)`）。由于接收到的流是一个 `Readable`，
你既可以通过流事件（`.on('data')` / `.on('end')`）消费它，也可以使用
`for await` 消费——`Readable` 本身就是异步可迭代的。为简洁起见，
下文示例均使用 `for await`。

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

流式传输需要 WebSocket、TCP 或 Unix 传输层。HTTP 传输层不会打开
流式通道——相反，它会在发送响应前**将 `async *` 生成器收集为一个数组**
（即 `netron/transport/http/server.ts` 中的 `collectAsyncGeneratorValues`）。
收集数量受 `maxAsyncGeneratorItems`（服务端选项，默认值为 `10000`，
对应常量 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）限制。当生成器超出该
限制时，服务端会抛出错误码为 `PAYLOAD_TOO_LARGE` 的 `TitanError`
（在同一方法中抛出）；其他（非 `TitanError`）迭代失败会返回目前已
收集到的部分结果，而不是让整个请求失败。因此，通过 HTTP 得到的是
有界批次而非实时流——若需真正的流式传输，请使用 WS/TCP/Unix，
或改用分页。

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

该方法是一个异步生成器（`async *`）。每次 `yield` 都会成为一个
发送给客户端的值。

## 消费流 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

只要服务端持续产生值，`for await` 循环就会一直运行。当服务端的
生成器返回时，循环结束。如果服务端抛出异常，循环也会抛出异常。

## 背压 {#backpressure}

这里的背压是真实生效的。生产者被封装在 `NetronWritableStream` 中，
使用标准的 `write()` → `await once('drain')` 循环；由于 `sendPacket`
对流数据包也会等待 socket 发送回调（已在 T#43 中修复），生产者能
感知到真实的 socket 拥塞，`async *` 生成器也会在 `yield` 处实际暂停。

不过，这里*确实*存在有界缓冲区：可读端的乱序重排与暂停读取队列同时
受限于 `10,000` 个数据包（`MAX_BUFFER_SIZE`）**以及** `16 MiB`
（`DEFAULT_MAX_PACKET_SIZE`），一旦超过任一上限，便会以背压错误**销毁
该流**；当读取需求恢复时，会在 `_read()` 中继续排空缓冲。重复或重传的
数据包会被忽略且不会重置截止时间，而无效索引、非末尾的空载荷或不
一致的终止状态会被拒绝。即使对于 `isLive: true` 的流，丢帧间隙仍会
强制执行 `streamTimeout`（连续的实时流依然可以无限期空闲，且后续
数据包无法延长此前丢帧间隙的截止时间）。`closeStream()` 会排空连续的
缓冲数据包，若存在丢帧间隙则以 `streamClosed` 销毁流；而 `forceClose()`
则会在仍有未投递的缓冲帧时以 `streamClosed` 销毁流；此外，当数据块
早于 RPC 结果到达时，`StreamReference.to` 会复用现有的急切接收器
（eager receiver）。系统还对每个对等节点设置了流数量上限，因此溢出
是一种受控处理的失败模式，而非不可能发生的情况。

这意味着较慢的客户端会拖慢较快的生产者。如果你需要在生产者侧主动
排空（例如生产者本身是一个会溢出的队列），请实现显式的丢弃或断开
逻辑：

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

取消操作在线路上是**单向传播的**，且方向至关重要。

**生产者 → 消费者**方向的取消通知是打通的。`NetronReadableStreamOptions`
和 `NetronWritableStreamOptions` 都接受可选的 `signal?: AbortSignal`
（若信号已中止则直接抛出异常）。当服务端的 `NetronWritableStream` 正常
结束（`end()`）时，会发送一个流结束（EOS）末尾块；当它被 `destroy()`
或中止时，会发送一个显式的 `TYPE_STREAM_CLOSE` 数据包
（`NetronWritableStream.finalizing`），且 `pipeFrom` 会立即取消阻塞中的
`iterator.next()` 和 `'drain'` 等待——直接调用 `source.destroy()` 或
`iterator.return()`，不会因数据源卡住而阻塞清理流程——同时消费端的
可读流会强制关闭（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` →
`stream.forceClose(reason)`）。这两种结束方式互斥——优雅结束使用 EOS
数据块，销毁则使用关闭数据包（`writable-stream.ts` 中的 `finalizing`
守卫可防止同时发送两者）。

**消费者 → 生产者**方向的取消通知*并未*打通。接收到的流是
`NetronReadableStream`，其 `destroy()`（`NetronReadableStream.destroy`）
仅在本地进行销毁——它**不会**向生产者发回任何数据包。代码中不存在让
已断开/销毁的可读流通知上游可写流的路径。因此，客户端干净地从
`for await` 循环中 `break` **不会**向服务端发送信号：生成器会继续被
拉取，直到下一次 `sendStreamChunk` 写入失效的 socket 失败（或连接断开），
此时 `pipeFrom` 会捕获错误并销毁可写流。不要指望客户端 `break` 能触发
及时的服务端清理——应将这种清理视为由写入失败驱动的最终清理，而非
即时清理。

由于写入端失败（或连接断开）时生成器*确实*会退出执行，请务必在
`finally` 中释放资源：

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

如果需要确定性的取消机制，请在服务上为客户端提供显式的
"unsubscribe"/"stop" 方法，而不是依赖迭代器清理。

## 重连 {#reconnection}

WebSocket 会自动重连（可通过客户端进行配置）。重连后，**流不会自动
恢复**——客户端必须重新订阅。这是有意为之的设计：服务端无法得知
客户端在断连期间遗漏了哪些数据。

若需实现可恢复的流，你的服务契约应当接受一个检查点参数：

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

客户端传入最后一次见到的 ID 以恢复订阅：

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

## 双向流 {#bidirectional-streaming}

Netron 没有单方法的*双工（duplex）*语法糖——单个方法不会返回一个
双向通道。但实现全双工的原语是完备的：`NetronWritableStream` 支持
**客户端→服务端**的流式传输，并且流（可读或可写）可以**作为方法参数
传递**——Netron 会将其序列化为流引用，并在对端重建一个实时流。

因此，对于全双工协议（如协同编辑、多人游戏），你可以组合单向流：
返回一个服务端→客户端流，和/或将一个客户端→服务端流作为参数传入。

## 性能 {#performance}

每个流包含：

- 一个持久连接（WS / TCP / Unix）。
- 一个按流分配的消息关联 ID。
- 各自一侧的一个异步迭代器。

每次 yield 的开销与一次一元调用（unary call）相同——即 msgpack 编码
加写入操作。吞吐量受限于传输层。

## 反模式 {#anti-patterns}

- **返回琐碎小值的流。** 每次 yield 只发送一个字符串的流非常浪费——
  每条消息的开销会超过载荷本身。应尽可能合并为数组批量发送。
- **未使用 `finally` 释放资源。** 每个流在取消时都必须执行清理。
  遗漏清理会导致资源泄漏，并在多次重连后不断累积。
- **无界缓冲。** 不要在没有背压控制的情况下缓冲数据。应当直接从
  源迭代器 yield，并让传输层施加背压。
- **在轮询即可胜任的场景下使用流。** 一个每 30 秒才 yield 一次的
  流本质上就是轮询，还平添了更多状态。此时应改用定时器调用的一元方法。
