---
sidebar_position: 5
id: "zh/utilities/msgpack"
slug: "/zh/docs/utilities/msgpack"
title: "msgpack 编解码"
description: "编码二进制 RPC 值、注册 JavaScript 类型并读取 MessagePack 数据帧。"
locale: "zh"
canonicalId: "utilities/msgpack"
canonicalSha256: "d6ee5bd6278b38d0"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron 使用该包来编码 RPC 参数和返回值。默认序列化器可处理普通数据，并为 `Date`、`Map`、`Set` 和 `BigInt` 等 JavaScript 值提供了扩展编解码器。

## 选择传输格式 {#why-messagepack-not-json}

当对端期望二进制负载或双方共享扩展编解码器时，请使用 MessagePack。JSON 更适合人类可读的配置、日志和 HTTP 客户端。在跨语言边界通信时，请与另一端约定好日期、整数和扩展值的表示方式。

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

默认序列化器已注册了此示例中使用的扩展类型。

## 内置原生类型 {#built-in-native-types}

| 类型 | 扩展 ID | 说明 |
| ---- | ------ | ----- |
| `Error`（含子类） | 126 | name + stack + message + 自定义自有字段 |
| `Date` | 125 | uint64 毫秒时间戳 |
| `Map<K, V>` | 124 | 键可以是任意可编码类型 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | 表达式源码 + 标志位 |
| `BigInt` | 120 | 任意精度（编码为字符串） |
| `Long` | 119 | 通过 `long` 库实现的 64 位整数 |
| `Buffer` | bin 格式 | 编码器的二进制输入。解码器也可以从 `Uint8Array` 视图读取已编码的字节。 |

这些类型会在导入时通过 `registerCommonTypesFor()` 注册到默认 `serializer` 上，因此 `encode`/`decode` 可以开箱即用。

## 自定义扩展 {#custom-extensions}

使用唯一 ID 在 `Serializer` 上注册自定义类型。用户类型使用 **1–99**（100–109 保留给 Netron，110–118 保留给内部类型，119–126 用于上述内置类型；有效范围为 0–127）。`encode` 回调**写入传入的缓冲区**；`decode` 从中读取：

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

新建的空 `new Serializer()` 实例不包含任何扩展类型——如果同时需要原生类型，请调用 `registerCommonTypesFor`。接收端需要完成相同的注册才能正确解码该类型。

## 读取消息 {#safe-decoding--trydecode}

`tryDecode` 读取第一个值并返回 `{ value, bytesConsumed }`，其中 `bytesConsumed` 是该编码值的精确字节长度。如果输入不完整或发生解码错误，则返回 `null`。当你需要针对完整帧抛出解码错误时，请使用 `decode`。调用方在多次调用之间持有输入缓冲区，并可通过 `subarray(message.bytesConsumed)` 切分剩余字节。以下示例使用了两条完整消息，以便清晰展示消息边界。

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

顶层的 `decode` 和 `tryDecode` 辅助函数同样遵循 `SmartBuffer` 的当前读取偏移量。如果需要在读取时就地推进 `SmartBuffer` 游标，请使用 `serializer.decode(cursor)`。

## 测量性能 {#performance}

请针对实际部署的负载和运行时环境进行基准测试。简短的 RPC 请求、大型集合以及已注册的扩展类型会走不同的代码路径。该包会分别对比编码和解码性能。在已构建的 Omni 检出目录中运行：

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

解码测量使用预先编码好的输入数据。在对比两个修订版本时，请记录 Node 版本、工作负载以及输出大小。

## Error 往返序列化 {#error-round-trips}

`Error`（及其标准子类）由内置的扩展类型 126 处理器编码——`name`、`message`、`stack` 以及任何自定义的**自有**字段都会保留：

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

服务端堆栈字符串会被保留——这在分布式调试中非常有用。请注意，构造函数会与一张**内置**错误类小表（`Error`、`TypeError`、`RangeError`、`SyntaxError`、`ReferenceError`、`EvalError`、`URIError`）进行匹配；自定义的 `class FooError extends Error` 可以往返保留其数据和 `.name`，但解码回来时会是一个普通的 `Error`，而不是 `FooError`。`Serializer` 上没有 `registerError` 方法。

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

提供带类型的 `writeXxx` / `readXxx` 方法（UInt8/Int8、16/32 位大端序、通过 `long` 实现的 64 位大端序、float/double），以及 `toBuffer()`、`getRemainingBuffer()` 和静态构造函数 `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`。支持自动扩容，无需预先指定大小。

## API 概览 {#api-surface}

| 导出项 | 用途 |
| --- | --- |
| `encode(value)` | 使用共享的默认序列化器编码单个值。 |
| `decode(bytes)` | 读取一个值，或在出错时抛出解码错误。 |
| `tryDecode(bytes)` | 读取一个值及其精确的 `bytesConsumed`，或返回 `null`。参见[读取消息](#safe-decoding--trydecode)。 |
| `serializer` | 访问共享序列化器及其已注册的扩展。 |
| `Serializer` | 使用此命名导出创建一个独立的编解码器注册表。 |
| `registerCommonTypesFor(instance)` | 在指定实例上注册该包的常用 JavaScript 扩展。 |
| `SmartBuffer` | 构建或读取字节序列。从 `@omnitron-dev/msgpack/smart-buffer` 导入。 |

## 在技术栈中的使用位置 {#where-its-used-in-the-stack}

Titan 的 Netron 数据包序列化器和 Netron 浏览器客户端各自配置了一个带有对端共享编解码器的 `Serializer`。数据包层还定义了服务引用和类型化错误。[Netron 序列化](../titan/netron/serialization.md)

## 协议兼容性 {#spec-compliance}

普通对象会编码其自有的可枚举字符串键：最多 15 对使用 `fixmap`，16 至 65,535 对使用 `map16`，更大的对象使用 `map32`。双向测试已覆盖与 `@msgpack/msgpack` 交互的 65,535、65,536 和 70,000 对键的场景。[MessagePack map 格式](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map` 使用扩展 124 并保留其键的类型。使用其他实现的对端需要针对 Omnitron 的扩展值配置匹配的编解码器。

## 何时使用 MessagePack 与 JSON {#when-to-use-vs-json}

| 使用 MessagePack | 使用 JSON |
| --------------- | -------- |
| 需要完整往返保留类型的 RPC | 便于浏览器调试的 HTTP API |
| 对体积敏感的存储场景 | 配置文件 |
| 包含大量二进制数据的负载 | 人类可读的日志 |
| 需保留数据结构的跨语言通信 | Web 标准接口（REST、GraphQL） |

对于 Omnitron 本身而言：线上通信层使用 MessagePack，配置和人工排查层使用 JSON。

## 另请参阅 {#see-also}

- [Netron 传输层](../frontend/netron/transports.md) — 默认使用此格式作为传输协议格式
- [common](./common.md) — 同级工具包
- [eventemitter](./eventemitter.md) — 与本包一同用于 titan-events
