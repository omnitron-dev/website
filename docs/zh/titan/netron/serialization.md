---
sidebar_position: 7
id: "zh/titan/netron/serialization"
slug: "/zh/docs/titan/netron/serialization"
title: "序列化"
description: "将 msgpack 作为传输格式——类型、自定义编解码器与覆盖时机。"
locale: "zh"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4c0302eaa8e53169"
---

# 序列化 {#serialization}

Netron 使用 `@omnitron-dev/msgpack` 对 RPC 参数、结果和错误进行编码。普通值使用 MessagePack 传输格式。JavaScript 类型和 Netron 服务引用使用通信双方约定的扩展码。Titan 与 Netron 浏览器客户端为这些值配置了相同的传输契约。
[MessagePack 与传输兼容性](../../utilities/msgpack.md#spec-compliance)

## 序列化器原生处理的类型 {#what-the-serializer-handles-natively}

| 类型 | 传输形式 |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 扩展类型 0，包含一个零字节 |
| `boolean` | true / false |
| `number` | 整数（8/16/32/64 位）或浮点数（32/64 位） |
| `string` | 带长度前缀的 UTF-8 |
| `Buffer` | bin（原始字节） |
| 普通对象 | map |
| 数组 | array |

除此之外的任何类型——`Date`、`BigInt`、`Map`、`Set` 以及自定义类——均通过*已注册类型*（见下文）处理。

## Titan 内置的已注册类型 {#registered-types-titan-ships}

已注册（“扩展”）类型由一个单字节代码与一组 `encode`/`decode` 回调配对组成。代码为单个字节，范围是 `0..127`，注册映射表（位于 `packages/msgpack/src/index.ts` 中的 `registerCommonTypesFor`）按如下方式划分该范围：

- **`119..126`** — 标准库 / 运行时类型（通用类型注册）。
- **`110..118`** — 保留（Titan 传输层在此注册了 `TitanError`，代码为 `110`）。
- **`100..109`** — Netron 自身的代理与流传输机制。
- **`1..99`** — 预留给用户自定义类型。

由 `registerCommonTypesFor`（`packages/msgpack/src/index.ts`）注册的通用类型如下：

| 类型 | 代码 | 传输形式 |
| ------- | ----- | --------------------------------------------------------------- |
| `Long` | `119` | 无符号标志 + 64 位整数（`long` 包） |
| `BigInt` | `120` | 编码为十进制字符串 |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | 大小前缀 + 每个值 |
| `Map` | `124` | 大小前缀 + 每个 `key`、`value` |
| `Date` | `125` | 作为 `UInt64` 的纪元毫秒数（非 ISO 格式） |
| `Error` | `126` | 标准错误 ID + `name` / `stack` / `message` + 自有自定义字段 |

（`122` 为保留代码，未使用。）

Titan 传输层（`packages/titan/src/netron/packet/serializer.ts`）注册了其余类型：

| 类型 | 代码 | 说明 |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError` | `110` | 完整的结构化错误，保留类与错误码 |
| `Definition` | `109` | 服务定义元数据（内部使用） |
| `Reference` | `108` | 服务引用（内部代理传输） |
| `StreamReference` | `107` | 流句柄（内部使用；参见[流式传输](./streaming.md)） |

`TitanError`（代码 `110`）使带类型的错误能够完整地跨网络传输。它**先于**通用类型注册（`packages/titan/src/netron/packet/serializer.ts`），正是为了确保其处理程序优先于通用的 `Error` 处理程序（`126`）被检查——由于 `TitanError` 继承自 `Error`，因此更具体的编解码器必须优先匹配。在解码时，它会使用 `code`、`message`、追踪字段、`cause` 链以及任何子类特有字段（`serviceId`、`requiredPermission`、`retryAfter` 等）重建对应的错误。为避免泄露服务端内部路径，堆栈跟踪**默认在传输中省略**（`packages/titan/src/netron/packet/serializer.ts` 中的 `includeStackTraces`，安全策略 T#38）。内部辅助函数 `getSerializerErrorOptions()` 和 `setSerializerErrorOptions({ includeStackTraces: true })` 位于 `netron/packet/serializer.ts` 中供内部诊断使用，在 `v0.4.46` 中不会从 `@omnitron-dev/titan/netron` 重新导出。

## 自定义类型 {#custom-types}

对于希望保持其自身类型发送（在接收端保留类身份）的领域类型，请在共享的 `serializer` 上注册该类型。其函数签名为**按位置传参**：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`，`packages/msgpack/src/serializer.ts`）。`typeCode` 必须在 `0..127` 范围内，否则 `register` 会抛出 `RangeError`；由于 `100..126` 为保留范围（见上表），请在 **`1..99`** 用户范围内选择代码。`encode` 回调签名为 `(value, buf) => void`，`decode` 回调则返回重建后的值。`buf` 是一个 `SmartBuffer`：使用 `serializer.encode(field, buf)` 写入字段，并按**相同的顺序**使用 `serializer.decode(buf)` 读回（或者像内置 `Date` 编解码器使用 `writeUInt64BE`/`readUInt64BE` 那样，直接使用缓冲区的类型化原语方法）。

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

通信双方必须就扩展码以及字段的顺序和编码方式达成一致。每一端都可以将该代码绑定到各自的构造函数。如果只有一端注册了该类型，或者两端的代码不一致，接收端将无法重建该值。

## 何时不应使用自定义编解码器 {#when-not-to-use-a-custom-codec}

- **对于 JSON 形态的数据。** 普通对象和数组会自动进行原生序列化。为 `User` 或 `Order` 编写自定义编解码器只会增加开销，而不会改变语义。
- **对于一次性使用的类型。** 自定义编解码器属于基础设施。如果只有一个方法用到某个类型，直接发送普通对象并在对端重建即可。
- **当通信双方独立更新时。** 接收端遇到未知的扩展码时会抛出异常。在发送新的扩展类型之前，请先上线读取端。

## 负载限制 {#payload-limits}

默认的数据包大小上限为 **16 MiB**（位于 `netron/packet/index.ts` 中的 `DEFAULT_MAX_PACKET_SIZE`），可通过每个传输层的 `maxPacketSize` 选项进行覆盖（位于 `netron/transport/types.ts` 中的 `maxPacketSize`）。该限制会在 msgpack 解码器运行**之前**于 `decodePacket`（同一文件中的 `decodePacket`）内部进行检查，从而防止超大帧迫使系统分配同等大小的临时缓冲区并导致主机内存溢出（OOM）。超出限制时，解码会抛出错误码为 `PAYLOAD_TOO_LARGE`（HTTP 413）的 `TitanError`。此外，TCP 传输层还会在读取消息体之前根据*声明的*长度直接拒绝请求（`TcpTransport`）。

在此基础上，每个传输层还各自设有消息体或帧大小上限：HTTP 传输层限制请求体大小（默认 **10 MB**；公开选项 `maxRequestSize` 接受字节数 `number` 或如 `'10mb'` 这样的人类可读字符串——参见 `transport/types.ts`），而 WebSocket 则有其自身的数值型 `maxPayload` 选项（`websocket/types.ts`）。不存在 `maxPayloadBytes` 选项。

对于更大数据量的传输（如文件上传、批量数据），请使用：

- **流式方法** —— 分块产出数据（yield），而不是一次性返回单个大数组。
- **带外传输** —— 通过 Netron 传递 URL 或存储键，然后经由独立的 HTTP 路径拉取或上传字节数据。

## 往返类型保真度 {#round-trip-type-fidelity}

通用编解码器会将 `Date` 编码为纪元毫秒数，将 `BigInt` 编码为十进制数字字符串，将 `Map` 编码为键值对数量后跟编码后的键和值。`undefined` 拥有自己独立的扩展类型。设置为 `undefined` 的字段在解码后仍会保留，并且可以与缺失字段或 `null` 区分开来。

应用数据请使用普通记录对象。自定义类需要已注册的编解码器才能重建实例。函数值和循环引用图无法作为普通记录进行传输。

## 性能 {#performance}

请基于具有代表性的请求和响应测量编解码开销。如果响应携带了未使用的字段，请在编码前对结果进行投影裁剪。对于超出传输层数据包限制的集合，请返回一个流。
[包基准测试](../../utilities/msgpack.md#performance)

## 反模式 {#anti-patterns}

- **发送整行数据库记录。** 仓储查询返回了包含所有列的完整行，但客户端只需要其中三列。请在服务端将结果投影为更精简的结构。
- **将字符串 ID 用作 `BigInt`。** msgpack 对 `BigInt` 的编码在编解码双向都会进行字符串转换。如果数值可以放入 `Number`（在 `Number.isSafeInteger` 范围内），请使用 `number`；如果是 64 位数据库 ID，请使用 `string`。
- **将错误编码为普通对象。** 这样做会丢失类身份信息。请使用 `TitanError` 子类，框架内置的编解码器会完整保留其类型信息。
