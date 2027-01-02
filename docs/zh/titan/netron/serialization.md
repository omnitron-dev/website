---
sidebar_position: 7
id: "zh/titan/netron/serialization"
slug: "/zh/docs/titan/netron/serialization"
title: "序列化"
description: "以 msgpack 作为传输格式 —— 类型、自定义编解码器及覆盖时机。"
locale: "zh"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4f10decb33a7ba83"
---

# 序列化 {#serialization}

Netron 使用 `@omnitron-dev/msgpack` 对 RPC 参数、结果和错误进行编码。普通值使用 MessagePack 传输格式。JavaScript 类型和 Netron 服务引用使用通信双方约定的扩展码。Titan 和 Netron 浏览器客户端为这些值配置了相同的传输契约。[MessagePack 与传输兼容性](../../utilities/msgpack.md#spec-compliance)

## 序列化器原生处理的类型 {#what-the-serializer-handles-natively}

| 类型 | 传输形式 |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 扩展码 0，包含一个零字节 |
| `boolean` | true / false |
| `number` | 整数（8/16/32/64 位）或浮点数（32/64 位） |
| `string` | 带长度前缀的 UTF-8 |
| `Buffer` | bin（原始字节） |
| 普通对象 | map |
| 数组 | array |

除此之外的一切 —— `Date`、`BigInt`、`Map`、`Set`、自定义类 —— 都通过*已注册类型*（见下文）进行处理。

## Titan 内置的已注册类型 {#registered-types-titan-ships}

已注册（“扩展”）类型是将单字节代码与 `encode`/`decode` 回调配对的机制。代码为单字节，`0..127`，注册映射（`packages/msgpack/src/index.ts` 中的 `registerCommonTypesFor`）将范围划分如下：

- **`119..126`** —— 标准库 / 运行时类型（通用类型注册）。
- **`110..118`** —— 保留（Titan 传输层在此处将 `TitanError` 注册为 `110`）。
- **`100..109`** —— Netron 自身的代理 / 流传输机制。
- **`1..99`** —— 留供你自己的自定义类型使用。

由 `registerCommonTypesFor`（`packages/msgpack/src/index.ts`）注册的通用类型：

| 类型 | 代码 | 传输形式 |
| ------- | ----- | --------------------------------------------------------------- |
| `Long` | `119` | 无符号标志 + 64 位整数（`long` 包） |
| `BigInt` | `120` | 编码为十进制字符串 |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | 大小前缀 + 每个值 |
| `Map` | `124` | 大小前缀 + 每个 `key`、`value` |
| `Date` | `125` | 作为 `UInt64` 的纪元毫秒数（非 ISO 格式） |
| `Error` | `126` | 标准错误 ID + `name` / `stack` / `message` + 自有自定义字段 |

（`122` 保留且未使用。）

Titan 传输层（`packages/titan/src/netron/packet/serializer.ts`）注册其余类型：

| 类型 | 代码 | 说明 |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError` | `110` | 结构化 `TitanError`，保留 `name`、`code`、`details` 和自有字段（解码时使用基础 `TitanError` 原型） |
| `Definition` | `109` | 服务定义元数据（内部） |
| `Reference` | `108` | 服务引用（内部代理传输） |
| `StreamReference` | `107` | 流句柄（内部；参见[流式传输](./streaming.md)） |

`TitanError`（代码 `110`）使类型化错误能够完整地跨网络传输。它特意在通用类型**之前**注册（`packages/titan/src/netron/packet/serializer.ts`），以便先于通用 `Error` 处理程序（`126`）进行检查 —— `TitanError` 继承自 `Error`，因此更具体的编解码器必须优先匹配。在解码时，它会重建一个基础 `TitanError`，携带原始的 `name`、`code`、`message`、追踪字段、`cause` 链以及自有的可枚举子类字段（`serviceId`、`requiredPermission`、`retryAfter` 等）—— 子类的 `instanceof` 原型不会跨网络恢复，因此接收方应根据 `e.code`（或 `e.name`）进行分支判断。堆栈跟踪**默认在传输中省略**（`packages/titan/src/netron/packet/serializer.ts` 中的 `includeStackTraces`，安全策略 T#38），以避免泄露服务端内部路径。`netron/packet/serializer.ts` 中存在内部的 `getSerializerErrorOptions()` 和 `setSerializerErrorOptions({ includeStackTraces: true })` 辅助函数用于内部诊断，但在 `v0.4.49` 中未从 `@omnitron-dev/titan/netron` 重新导出。

## 自定义类型 {#custom-types}

对于希望按其自身类型发送（并在接收端保留类标识）的领域类型，请在共享的 `serializer` 上注册类型。其签名为**按位置传参**：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`，`packages/msgpack/src/serializer.ts`）。`typeCode` 必须在 `0..127` 范围内，否则 `register` 会抛出 `RangeError`；请在 **`1..99`** 用户区间中选择一个代码，因为 `100..126` 已被保留（见上表）。`encode` 回调签名为 `(value, buf) => void`，而 `decode` 回调返回重建后的值。`buf` 是一个 `SmartBuffer`：使用 `serializer.encode(field, buf)` 写入字段，并按**相同顺序**使用 `serializer.decode(buf)` 将其读回（或直接使用缓冲区的类型化原语，就像内置 `Date` 编解码器使用 `writeUInt64BE`/`readUInt64BE` 一样）。

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

通信双方必须在扩展代码以及字段的顺序和编码方式上达成一致。每一方都可以将该代码绑定到各自的构造函数。如果只有一方注册了该类型，或代码不一致，接收方将无法重建该值。

## 何时不使用自定义编解码器 {#when-not-to-use-a-custom-codec}

- **对于 JSON 形态的数据。** 普通对象和数组可原生序列化。为 `User` 或 `Order` 编写自定义编解码器只会增加开销，而不会改变语义。
- **对于一次性类型。** 自定义编解码器属于基础设施。如果只有一个方法用到某个类型，只需发送普通对象并在另一端重建即可。
- **当通信双方独立更新时。** 接收方遇到未知的扩展代码时会抛出异常。请在发送新的扩展类型之前先部署读取端。

## 载荷限制 {#payload-limits}

默认的数据包上限为 **16 MiB**（`netron/packet/index.ts` 中的 `DEFAULT_MAX_PACKET_SIZE`），可通过 `maxPacketSize` 选项（`netron/transport/types.ts` 中的 `maxPacketSize`）按传输层进行覆盖。该限制在 `decodePacket` 内部、msgpack 解码器运行**之前**进行检查（同一文件中的 `decodePacket`），因此过大的帧不会强制触发同等大小的临时内存分配并导致主机 OOM。超过限制时，解码会抛出带有 `PAYLOAD_TOO_LARGE` 代码（HTTP 413）的 `TitanError`。此外，TCP 会在读取消息体之前根据*声明的*长度直接拒绝（`TcpTransport`）。

每个传输层还在其之上叠加了自己的请求体/帧上限：HTTP 传输层限制请求体大小（默认为 **10 MB**；`TransportOptions.maxRequestSize` 在 `transport/types.ts` 中被类型定义为人类可读的大小 `string`，例如 `'10mb'`、`'512kb'` 或 `'1024b'`，不过 `server.ts` 在运行时也会解析数字字节数），而 WebSocket 则有自己的数值型 `maxPayload`（`websocket/types.ts`）。不存在 `maxPayloadBytes` 选项。

对于更大规模的传输（文件上传、批量数据），请使用：

- **流式方法** —— 分块产生（yield）数据，而不是一次性返回巨大的数组。
- **带外传输** —— 通过 Netron 传递 URL 或存储键；再通过独立的 HTTP 路径获取或上传字节数据。

## 往返类型保真度 {#round-trip-type-fidelity}

通用编解码器将 `Date` 编码为纪元毫秒数，将 `BigInt` 编码为十进制数字字符串，将 `Map` 编码为键值对数量后跟编码后的键和值。`undefined` 拥有独立的扩展类型。设置为 `undefined` 的字段在解码后仍然存在，并且可以与缺失字段或 `null` 区分开来。

应用数据请使用普通记录（plain records）。自定义类需要注册编解码器才能重新创建实例。函数值和循环引用图无法作为普通记录传输。

## 性能 {#performance}

在具有代表性的请求和响应上测量编解码开销。如果响应携带了未使用的字段，请在编码前对结果进行投影裁剪。对于超出传输层数据包限制的集合，请返回流。[包基准测试](../../utilities/msgpack.md#performance)

## 反模式 {#anti-patterns}

- **发送完整的数据库行。** 仓储查询返回包含所有列的行，但客户端只需要其中三列。请在服务端将其投影为更小的结构。
- **将字符串 ID 作为 `BigInt` 发送。** msgpack 的 `BigInt` 编码在双向都会进行字符串转换。如果值在 `Number` 范围内（在 `Number.isSafeInteger` 之内），请使用 `number`；如果是 64 位数据库 ID，请使用 `string`。
- **将错误编码为普通对象。** 这会剥离 `TitanError` 的结构、`code` 和 `name`。请抛出 `TitanError`（或其子类），以便编解码器保留 `name`、`code`、`details` 和自有的可枚举字段（在接收端通过 `e.code` 或 `e.name` 进行区分）。
