---
sidebar_position: 5
id: "zh/utilities/msgpack"
slug: "/zh/docs/utilities/msgpack"
title: "msgpack 编解码"
description: "编码二进制 RPC 值、注册 JavaScript 类型并读取 MessagePack 帧。"
locale: "zh"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron 使用该包对 RPC 参数和结果进行编码。默认序列化器支持普通数据，并为 `Date`、`Map`、`Set` 和 `BigInt` 等 JavaScript 值提供扩展编解码器。

## 选择传输格式 {#why-messagepack-not-json}

当对端期望接收二进制负载或双方共享扩展编解码器时，请使用 MessagePack。JSON 适合用于人类可读的配置、日志和 HTTP 客户端。跨语言边界通信时，请与对端协商一致日期、整数和扩展值的表示形式。

## 快速入门 {#quick-start}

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

默认序列化器已注册本示例中使用的扩展类型。

## 内置原生类型 {#built-in-native-types}

| 类型 | 扩展 ID | 说明 |
| ---- | ------ | ----- |
| `Error`（含子类） | 126 | name + stack + message + 自定义自有字段 |
| `Date` | 125 | uint64 毫秒级时间戳 |
| `Map<K, V>` | 124 | 键可以是任意可编码类型 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | 源模式（Source）+ 修饰符（flags） |
| `BigInt` | 120 | 任意精度整数（编码为字符串） |
| `Long` | 119 | 通过 `long` 库表示的 64 位整数 |
| `Buffer` | bin 格式 | 编码器的二进制输入。解码器也会从 `Uint8Array` 视图中读取已编码字节。 |

这些类型在导入时通过 `registerCommonTypesFor()` 注册到默认的 `serializer` 上，因此 `encode`/`decode` 开箱即用。

## 自定义扩展 {#custom-extensions}

使用唯一 ID 在 `Serializer` 上注册你自己的类型。用户类型使用 **1–99**（100–109 保留给 Netron，110–118 保留给内部类型，119–126 为上述内置类型；有效范围为 0–127）。`encode` 回调会**写入提供的缓冲区**；`decode` 则从缓冲区读取：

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

空构造的 `new Serializer()` 不包含任何内置扩展——如果同时需要原生类型，请调用 `registerCommonTypesFor`。对于需要自定义谓词检查而非类构造函数的值，请配合使用 `serializer.registerEncoder(id, check, encode)` 和 `serializer.registerDecoder(id, decode)`——注意与 `register()` 不同（后者的 `encode(obj, buf)` 向 `SmartBuffer` 写入并返回 `void`），`registerEncoder` 的 `encode(obj)` 回调必须**返回一个包含已编码负载字节的 `Buffer`**。接收端需要相同的注册配置才能正确解码该类型。

## 读取消息 {#safe-decoding--trydecode}

`tryDecode` 读取第一个值并返回 `{ value, bytesConsumed }`，其中 `bytesConsumed` 是该已编码值的精确字节长度。对于不完整的输入或解码错误，它返回 `null`。当你需要针对完整帧抛出解码错误时，请使用 `decode`。调用方在多次调用之间持有输入缓冲区，并可通过 `subarray(message.bytesConsumed)` 切分剩余字节。本示例使用两条完整消息以便展示消息边界。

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

顶层的 `decode` 和 `tryDecode` 辅助函数也会遵循 `SmartBuffer` 当前的读取偏移量。如果希望在读取时就地推进 `SmartBuffer` 游标，请使用 `serializer.decode(cursor)`。

## 测量性能 {#performance}

请针对你实际部署的负载和运行时进行基准测试。简短的 RPC 请求、大型集合以及已注册的扩展类型会走不同的代码路径。该包分别对比编码和解码性能。在已构建的 Omni 检出目录中运行：

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

解码测试使用预先编码的输入。对比两个修订版本时，请记录 Node 版本、工作负载及输出大小。

## 错误对象往返传输 {#error-round-trips}

`Error`（及其标准子类）由内置的扩展类型 126 处理器进行编码——`name`、`message`、`stack` 以及任意自定义的**自有**字段都会保留下来：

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

服务端的堆栈字符串会被保留下来，这非常有助于分布式调试。请注意，构造函数仅会与一小部分**内置**错误类表（`Error`、`TypeError`、`RangeError`、`SyntaxError`、`ReferenceError`、`EvalError`、`URIError`）进行匹配；自定义的 `class FooError extends Error` 可以保留其数据和 `.name` 进行往返传输，但解码后会还原为普通的 `Error`，而非 `FooError`。`Serializer` 上没有 `registerError` 方法。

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

提供带类型的 `writeXxx` / `readXxx` 方法（UInt8/Int8、16/32 位大端序、通过 `long` 实现的 64 位大端序、float/double）、游标/缓冲区辅助接口（`roffset`、`woffset`、`length`、`skipRead`、`slice`、`toString`、`write`）、`toBuffer()`、`getRemainingBuffer()` 以及静态构造函数 `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`。支持自动扩容，无需预先指定大小。

## API 概览 {#api-surface}

| 导出项 | 用途 |
| --- | --- |
| `encode(value)` | 使用共享的默认序列化器编码单个值。 |
| `decode(bytes)` | 读取一个值，或在失败时抛出解码错误。 |
| `tryDecode(bytes)` | 读取一个值及其精确的 `bytesConsumed`，或返回 `null`。参见[读取消息](#safe-decoding--trydecode)。 |
| `serializer` | 访问共享的序列化器及其已注册的扩展。 |
| `Serializer` | 使用此命名导出创建独立的编解码器注册表。 |
| `registerCommonTypesFor(instance)` | 在实例上注册该包的常用 JavaScript 扩展。 |
| `SmartBuffer` | 构建或读取字节序列。从 `@omnitron-dev/msgpack/smart-buffer` 导入。 |

## 在技术栈中的使用场景 {#where-its-used-in-the-stack}

Titan 的 Netron 数据包序列化器和 Netron 浏览器客户端各自都会使用对端共享的编解码器来配置一个 `Serializer`。数据包层还定义了服务引用和类型化错误。[Netron 序列化](../titan/netron/serialization.md)

## 线协议兼容性 {#spec-compliance}

普通对象会编码其自身的可枚举字符串键：最多 15 对使用 `fixmap`，16 到 65,535 对使用 `map16`，更大的对象使用 `map32`。双向测试已覆盖使用 `@msgpack/msgpack` 进行的 65,535、65,536 和 70,000 对键的编解码。[MessagePack map 格式](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript 的 `Map` 使用扩展类型 124，并保留其键的类型。使用其他实现的对端需要针对 Omnitron 的扩展值配置匹配的编解码器。

## 何时使用 MessagePack 与 JSON {#when-to-use-vs-json}

| 使用 MessagePack | 使用 JSON |
| --------------- | -------- |
| 需要类型往返保留的 RPC | 可在浏览器中调试的 HTTP API |
| 对体积敏感的存储 | 配置文件 |
| 以二进制为主的负载 | 人类可读的日志 |
| 保留结构的跨语言通信 | Web 标准接口（REST、GraphQL） |

就 Omnitron 本身而言：线传输层使用 MessagePack，配置和人工检视层使用 JSON。

## 另请参阅 {#see-also}

- [Netron 传输层](../frontend/netron/transports.md) — 默认使用此格式作为线传输格式
- [common](./common.md) — 同级工具包
- [eventemitter](./eventemitter.md) — 在 titan-events 中配合使用
