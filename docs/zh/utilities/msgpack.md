---
sidebar_position: 5
id: "zh/utilities/msgpack"
slug: "/zh/docs/utilities/msgpack"
title: "msgpack 编解码"
description: "编码二进制 RPC 值、注册 JavaScript 类型并读取 MessagePack 帧。"
locale: "zh"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron 使用此包来编码 RPC 参数和结果。默认序列化器处理普通数据，并为 `Date`、`Map`、`Set` 和 `BigInt` 等 JavaScript 值提供扩展编解码器。

## 选择传输格式 {#why-messagepack-not-json}

当对端期望二进制载荷，或双方共享扩展编解码器时，请使用 MessagePack。JSON 更适合人类可读的配置、日志和 HTTP 客户端。对于跨语言边界，请与另一端点就日期、整数和扩展值的表示形式达成一致。

## 快速开始 {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

默认序列化器已注册本示例中所使用的扩展类型。

## 内置原生类型 {#built-in-native-types}

| 类型 | 扩展 ID | 说明 |
| ---- | ------ | ----- |
| `Error`（含子类） | 126 | name + stack + message + 自定义自有字段 |
| `Date` | 125 | uint64 毫秒时间戳 |
| `Map<K, V>` | 124 | 键可以是任意可编码类型 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | 源模式（source）+ 标志位（flags） |
| `BigInt` | 120 | 任意精度（编码为字符串） |
| `Long` | 119 | 通过 `long` 库实现的 64 位整数 |
| `Buffer` | bin 格式 | 编码器的二进制输入。解码器也会从 `Uint8Array` 视图中读取已编码的字节。 |

由 `registerCommonTypesFor()` 在导入时注册到默认 `serializer` 上，因此 `encode`/`decode` 可开箱即用地处理这些类型。

## 自定义扩展 {#custom-extensions}

使用唯一 ID 在 `Serializer` 上注册你自己的类型。用户类型使用 **1–99**（100–109 保留给 Netron，110–118 保留给内部类型，119–126 保留给上述内置类型；有效范围为 0–127）。`encode` 回调**将内容写入提供的缓冲区**；`decode` 则从中读取：

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

裸 `new Serializer()` 实例初始为空——如果你还需要原生类型，请调用 `registerCommonTypesFor`。对于需要自定义谓词检查而非类构造函数的值，请使用 `serializer.registerEncoder(id, check, encode)` 并配合 `serializer.registerDecoder(id, decode)`。接收端需要相同的注册才能正确解码该类型。

## 读取消息 {#safe-decoding--trydecode}

`tryDecode` 会读取第一个值并返回 `{ value, bytesConsumed }`，其中 `bytesConsumed` 是该已编码值的精确字节长度。对于不完整的输入或解码错误，它会返回 `null`。当你需要针对完整帧抛出错误时，请使用 `decode`。在多次调用之间，调用方拥有输入缓冲区的所有权，可以使用 `subarray(message.bytesConsumed)` 对剩余字节进行切片。本示例使用两条完整消息，以便清晰展示消息边界。

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

顶层的 `decode` 和 `tryDecode` 辅助函数也会遵循 `SmartBuffer` 当前的读取偏移量。当你希望在读取时原地推进 `SmartBuffer` 游标时，请使用 `serializer.decode(cursor)`。

## 性能测量 {#performance}

请针对你实际部署的载荷与运行时进行基准测试。简短的 RPC 请求、大型集合以及已注册的扩展类型会触发不同的执行路径。该包会分别对比编码和解码性能。在已构建的 Omni 检出目录中运行

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

解码测量使用预先编码的输入数据。对比两个修订版本时，请记录 Node 版本、工作负载及输出大小。

## 错误往返传输 {#error-round-trips}

`Error`（及其标准子类）由内置的扩展类型 126 处理器进行编码——`name`、`message`、`stack` 以及任何自定义的**自有**字段都会完整保留：

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

服务端堆栈字符串会被保留——这对于分布式调试非常有用。请注意，构造函数会与一小部分**内置**错误类表（`Error`、`TypeError`、`RangeError`、`SyntaxError`、`ReferenceError`、`EvalError`、`URIError`）进行匹配；自定义的 `class FooError extends Error` 在往返传输后会保留其数据和 `.name`，但解码回来时是一个普通 `Error`，而非 `FooError`。`Serializer` 上没有 `registerError` 方法。

## SmartBuffer {#smartbuffer}

内部自动扩容的缓冲区构建器，从 `./smart-buffer` 子路径导出：

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

提供类型化的 `writeXxx` / `readXxx` 方法（UInt8/Int8、16/32 位大端序、通过 `long` 实现的 64 位大端序、float/double）、游标与缓冲区辅助成员（`roffset`、`woffset`、`length`、`skipRead`、`slice`、`toString`、`write`）、`toBuffer()`、`getRemainingBuffer()` 以及静态构造函数 `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`。支持自动扩容，无需预先指定大小。

## API 概览 {#api-surface}

| 导出项 | 用途 |
| --- | --- |
| `encode(value)` | 使用共享的默认序列化器编码单个值。 |
| `decode(bytes)` | 读取一个值，或在出错时抛出解码错误。 |
| `tryDecode(bytes)` | 读取一个值及其精确的 `bytesConsumed`，或者返回 `null`。参见[读取消息](#safe-decoding--trydecode)。 |
| `serializer` | 访问共享序列化器及其已注册的扩展。 |
| `Serializer` | 使用此命名导出创建独立的编解码器注册表。 |
| `registerCommonTypesFor(instance)` | 在指定实例上注册本包提供的常用 JavaScript 扩展。 |
| `SmartBuffer` | 构建或读取字节序列。从 `@omnitron-dev/msgpack/smart-buffer` 导入。 |

## 在栈中的使用位置 {#where-its-used-in-the-stack}

Titan 的 Netron 数据包序列化器和 Netron 浏览器客户端各自使用其对端共享的编解码器来配置 `Serializer`。数据包层还定义了服务引用和类型化错误。[Netron 序列化](../titan/netron/serialization.md)

## 线缆协议兼容性 {#spec-compliance}

普通对象会编码其自身可枚举的字符串键：最多 15 个键值对使用 `fixmap`，16 至 65,535 个使用 `map16`，更大的对象使用 `map32`。双向测试已覆盖与 `@msgpack/msgpack` 之间的 65,535、65,536 和 70,000 个键值对场景。[MessagePack map 格式](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map` 使用扩展 124 并保留其键的类型。使用其他实现的对端需要具备与 Omnitron 扩展值相匹配的编解码器。

## 何时使用 MessagePack 与 JSON {#when-to-use-vs-json}

| 使用 MessagePack | 使用 JSON |
| --------------- | -------- |
| 需要保留类型往返传输的 RPC | 可在浏览器中调试的 HTTP API |
| 对体积敏感的存储 | 配置文件 |
| 包含大量二进制数据的载荷 | 人类可读的日志 |
| 保留数据结构的跨语言通信 | Web 标准（REST、GraphQL） |

对于 Omnitron 本身：底层传输协议使用 MessagePack，配置与人工查看层使用 JSON。

## 另请参阅 {#see-also}

- [Netron 传输](../frontend/netron/transports.md) — 将此包作为默认传输格式
- [common](./common.md) — 同级工具包
- [eventemitter](./eventemitter.md) — 在 titan-events 中配合使用
