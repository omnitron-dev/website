---
sidebar_position: 7
id: "zh/titan/netron/serialization"
slug: "/zh/docs/titan/netron/serialization"
title: "序列化"
description: "将 msgpack 作为线格式——类型、自定义编解码器与何时覆写。"
locale: "zh"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# 序列化 {#serialization}

Netron 使用 `@omnitron-dev/msgpack` 对 RPC 参数、结果和错误进行编码。普通值使用 MessagePack 线格式。JavaScript 类型和 Netron 服务引用使用通信双方约定的扩展码。Titan 和 Netron 浏览器客户端为这些值配置了相同的线协议契约。
[MessagePack 与线格式兼容性](../../utilities/msgpack.md#spec-compliance)

## 序列化器原生支持的类型 {#what-the-serializer-handles-natively}

| 类型                | 线格式                                 |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 扩展类型 0，包含一个零字节 |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) 或 float (32/64)      |
| `string`            | 带长度前缀的 UTF-8                     |
| `Buffer` | bin（原始字节） |
| 普通对象            | map                                    |
| 数组                | array                                  |

其他任何类型——如 `Date`、`BigInt`、`Map`、`Set` 及自定义类——均通过*注册类型*（见下文）处理。

## Titan 内置的注册类型 {#registered-types-titan-ships}

注册（“扩展”）类型由一个单字节代码与一对 `encode`/`decode` 回调组成。代码为单字节，范围 `0..127`，注册表（`packages/msgpack/src/index.ts` 中的 `registerCommonTypesFor`）按如下方式划分该范围：

- **`119..126`** —— 标准库 / 运行时类型（常用类型注册）。
- **`110..118`** —— 保留（`TitanError` 由 Titan 线协议层注册在此处的 `110`）。
- **`100..109`** —— Netron 自身的代理/流线路协议。
- **`1..99`** —— 供开发者使用的自定义类型。

由 `registerCommonTypesFor`（`packages/msgpack/src/index.ts`）注册的常用类型：

| 类型     | 代码  | 线格式                                                          |
| -------- | ----- | --------------------------------------------------------------- |
| `Long`   | `119` | 无符号标志 + 64 位整数（`long` 包）                             |
| `BigInt` | `120` | 编码为十进制字符串                                              |
| `RegExp` | `121` | `source` + `flags`                                              |
| `Set`    | `123` | 大小前缀 + 各个值                                               |
| `Map`    | `124` | 大小前缀 + 各组 `key`、`value`                                  |
| `Date`   | `125` | 以 `UInt64` 表示的纪元毫秒数（非 ISO 格式）                     |
| `Error`  | `126` | 标准错误 ID + `name` / `stack` / `message` + 自有自定义字段     |

（`122` 为保留代码，未使用。）

其余类型由 Titan 线协议层（`packages/titan/src/netron/packet/serializer.ts`）注册：

| 类型              | 代码  | 说明                                                    |
| ----------------- | ----- | ------------------------------------------------------- |
| `TitanError`      | `110` | 完整结构化错误，保留类与错误码                          |
| `Definition`      | `109` | 服务定义元数据（内部使用）                              |
| `Reference`       | `108` | 服务引用（内部代理连线）                                |
| `StreamReference` | `107` | 流句柄（内部使用；参见[流式传输](./streaming.md)）      |

`TitanError`（代码 `110`）确保类型化错误能够在网络传输中保持完整。它特意在常用类型**之前**注册（`packages/titan/src/netron/packet/serializer.ts`），以便其处理器在通用 `Error` 处理器（`126`）之前被匹配到——由于 `TitanError` 继承自 `Error`，更具体的编解码器必须优先命中。解码时，它会重建对应的错误对象，还原其 `code`、`message`、追踪字段、`cause` 链以及任意子类特有字段（`serviceId`、`requiredPermission`、`retryAfter` 等）。**默认情况下，线上传输会省略堆栈跟踪**（`packages/titan/src/netron/packet/serializer.ts` 中的 `includeStackTraces`，安全策略 T#38），以避免泄露服务端内部路径；开发工具可通过 `setSerializerErrorOptions({ includeStackTraces: true })` 选择开启。

## 自定义类型 {#custom-types}

对于希望按原样传输（在接收端保留类身份）的领域类型，可在共享的 `serializer` 上注册类型。其函数签名为**按位置传参**：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`，位于 `packages/msgpack/src/serializer.ts`）。`typeCode` 必须在 `0..127` 范围内，否则 `register` 会抛出 `RangeError`；请选择 **`1..99`** 用户区间内的代码，因为 `100..126` 已被保留（见上表）。`encode` 回调签名为 `(value, buf) => void`，`decode` 回调返回重建后的值。`buf` 是一个 `SmartBuffer`：写入字段时调用 `serializer.encode(field, buf)`，读取时则按**相同顺序**调用 `serializer.decode(buf)`（也可以直接使用缓冲区的类型化原语，就像内置 `Date` 编解码器使用 `writeUInt64BE`/`readUInt64BE` 那样）。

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

通信双方必须对扩展代码以及字段的顺序和编码方式达成一致。每一端都可以将该代码绑定到各自的构造函数。如果只有一端进行了注册，或者双方代码不一致，接收方将无法重建该值。

## 何时不应使用自定义编解码器 {#when-not-to-use-a-custom-codec}

- **对于 JSON 结构的数据。** 普通对象和数组可原生序列化。为 `User` 或 `Order` 编写自定义编解码器只会增加开销，而不会改变语义。
- **对于一次性使用的类型。** 自定义编解码器属于基础设施。如果只有一个方法使用某类型，直接发送普通对象并在对端重建即可。
- **当通信双方独立更新时。** 接收方遇到未知扩展代码会抛出异常。请先部署读取方，再发送新的扩展类型。

## 负载限制 {#payload-limits}

默认数据包上限为 **16 MiB**（`netron/packet/index.ts` 中的 `DEFAULT_MAX_PACKET_SIZE`），可通过传输层的 `maxPacketSize` 选项按传输层覆盖（`netron/transport/types.ts` 中的 `maxPacketSize`）。该限制会在 msgpack 解码器运行**之前**于 `decodePacket` 内部检查（同一文件中的 `decodePacket`），从而避免超大帧触发对应大小的临时缓冲区分配并导致宿主进程 OOM。超出限制时，解码会抛出错误码为 `PAYLOAD_TOO_LARGE`（HTTP 413）的 `TitanError`。TCP 传输还会在读取消息体之前根据*声明*长度直接拒绝请求（`TcpTransport`）。

各传输层在此之上还设有各自的请求体/帧上限：HTTP 传输限制请求体大小（默认 **10 MB**；公开选项为 `maxRequestSize`，格式为人类可读字符串如 `'10mb'`——位于 `transport/types.ts`），WebSocket 则有独立的数值型 `maxPayload` 选项（`websocket/types.ts`）。不存在 `maxPayloadBytes` 选项。

对于更大规模的传输（文件上传、大批量数据），请使用：

- **流式方法** —— 分块 yield 数据，而非一次性返回大数组。
- **带外传输** —— 通过 Netron 传递 URL 或存储键；再通过独立的 HTTP 路径拉取/上传字节流。

## 往返类型保真度 {#round-trip-type-fidelity}

常用编解码器将 `Date` 编码为纪元毫秒数，将 `BigInt` 编码为十进制数字，将 `Map` 编码为键值对数量及随后的各组键与值。`undefined` 拥有独立的扩展类型。设置为 `undefined` 的字段在解码后仍然存在，并且可以与缺失字段或 `null` 区分开来。

应用数据应使用普通记录（plain records）。自定义类需要注册编解码器才能重新创建实例。函数值和循环引用图无法作为普通记录进行传输。

## 性能 {#performance}

在具有代表性的请求和响应上测量编码和解码开销。如果响应包含未使用的字段，请在编码前对结果进行投影精简。对于超过传输层数据包限制的集合，请改用流式返回。
[包基准测试](../../utilities/msgpack.md#performance)

## 反模式 {#anti-patterns}

- **发送完整的数据库行。** 仓储查询返回包含所有列的整行数据，而客户端只需其中三列。请在服务端将其投影为更小的结构。
- **将字符串 ID 作为 `BigInt` 传输。** msgpack 的 `BigInt` 编码在编解码双向都会进行字符串转换。如果数值在 `Number` 安全范围内（不超过 `Number.isSafeInteger`），请使用 `number`；如果是 64 位数据库 ID，请使用 `string`。
- **将错误编码为普通对象。** 这会丢失类身份。请使用 `TitanError` 子类；框架自带的编解码器会完整保留它们。
