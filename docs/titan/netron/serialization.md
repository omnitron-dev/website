---
id: "titan/netron/serialization"
slug: "/docs/titan/netron/serialization"
sidebar_position: 7
title: Serialization
description: msgpack as the wire format — types, custom codecs, when to override.
---

# Serialization

Netron encodes RPC arguments, results and errors with `@omnitron-dev/msgpack`.
Plain values use MessagePack wire formats. JavaScript types and Netron service
references use extension codes agreed by both peers. Titan and the Netron
browser client configure the same wire contracts for these values.
[MessagePack and wire compatibility](../../utilities/msgpack.md#spec-compliance)

## What the serializer handles natively {#what-the-serializer-handles-natively}

| Type                | Wire form                              |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | extension 0, containing one zero byte |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) or float (32/64)      |
| `string`            | utf-8 with length prefix               |
| `Buffer` | bin (raw bytes) |
| Plain objects       | map                                    |
| Arrays              | array                                  |

Anything else — `Date`, `BigInt`, `Map`, `Set`, custom classes —
is handled through *registered types* (below).

## Registered types Titan ships {#registered-types-titan-ships}

A registered ("extension") type is a single-byte code paired with an
`encode`/`decode` callback. Codes are a single byte, `0..127`, and the
registration map (`registerCommonTypesFor` in `packages/msgpack/src/index.ts`) partitions the
range like this:

- **`119..126`** — standard library / runtime types (the common-type
  registrations).
- **`110..118`** — reserved (`TitanError` is registered here, at
  `110`, by the Titan wire layer).
- **`100..109`** — Netron's own proxy/stream wiring.
- **`1..99`** — free for your own custom types.

The common types registered by
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Type    | Code  | Wire form                                                       |
| ------- | ----- | --------------------------------------------------------------- |
| `Long`  | `119` | unsigned flag + 64-bit int (the `long` package)                 |
| `BigInt`| `120` | encoded as a decimal string                                     |
| `RegExp`| `121` | `source` + `flags`                                              |
| `Set`   | `123` | size prefix + each value                                        |
| `Map`   | `124` | size prefix + each `key`, `value`                               |
| `Date`  | `125` | epoch millis as `UInt64` (not ISO)                              |
| `Error` | `126` | std-error id + `name` / `stack` / `message` + own custom fields |

(`122` is reserved and unused.)

The Titan wire layer
(`packages/titan/src/netron/packet/serializer.ts`) registers the rest:

| Type              | Code  | Notes                                              |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError`      | `110` | Structured `TitanError`, preserving `name`, `code`, `details` and own fields (base `TitanError` prototype on decode) |
| `Definition`      | `109` | Service definition metadata (internal)             |
| `Reference`       | `108` | Service reference (internal proxy wiring)           |
| `StreamReference` | `107` | Stream handle (internal; see [Streaming](./streaming.md)) |

`TitanError` (code `110`) is what makes typed errors travel across the
wire intact. It is registered **before** the common types
(`packages/titan/src/netron/packet/serializer.ts`) precisely so its handler is checked ahead of the
generic `Error` handler (`126`) — `TitanError` extends `Error`, so the
more specific codec must win. On decode it reconstructs a base `TitanError`
carrying the original `name`, `code`, `message`, tracing fields, `cause` chain,
and own enumerable subclass fields (`serviceId`, `requiredPermission`,
`retryAfter`, …) — subclass `instanceof` prototypes are not restored across
the wire, so receivers should branch on `e.code` (or `e.name`). Stack traces are **omitted on the wire by default**
(`includeStackTraces` in `packages/titan/src/netron/packet/serializer.ts`, security policy T#38) to avoid leaking
server-internal paths. The internal `getSerializerErrorOptions()` and
`setSerializerErrorOptions({ includeStackTraces: true })` helpers exist in
`netron/packet/serializer.ts` for internal diagnostics, and are not re-exported
from `@omnitron-dev/titan/netron` in `v0.4.48`.

## Custom types {#custom-types}

For domain types you want to send as themselves (preserving class
identity on the receiver), register a type on the shared `serializer`.
The signature is **positional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` must be in
`0..127` or `register` throws a `RangeError`; pick one in the
**`1..99`** user band, since `100..126` are reserved (see the tables
above). The `encode` callback is `(value, buf) => void` and the
`decode` callback returns the reconstructed value. `buf` is
a `SmartBuffer`: write fields with `serializer.encode(field, buf)` and
read them back, in the **same order**, with `serializer.decode(buf)`
(or use the buffer's typed primitives directly, like the built-in
`Date` codec does with `writeUInt64BE`/`readUInt64BE`).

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

Both peers must agree on the extension code and the order and encoding of
its fields. Each peer can bind the code to its own constructor. If only one side registers it,
or the codes differ, the receiver cannot reconstruct the value.

## When NOT to use a custom codec {#when-not-to-use-a-custom-codec}

- **For JSON-shaped data.** Plain objects and arrays serialise
  natively. A custom codec for `User` or `Order` adds overhead
  without changing semantics.
- **For one-off types.** Custom codecs are infrastructure. If only
  one method uses a type, just send a plain object and reconstruct
  on the other side.
- **When peers update independently.** A receiver throws on an unknown
  extension code. Introduce the reader before sending a new extension.

## Payload limits {#payload-limits}

The default packet ceiling is **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` in `netron/packet/index.ts`), overridable per
transport via the `maxPacketSize` option (`maxPacketSize` in `netron/transport/types.ts`). It
is checked inside `decodePacket` **before** the msgpack decoder runs
(`decodePacket` in the same file), so an oversized frame can't force a matching
scratch allocation and OOM the host. Over the limit, decoding throws a
`TitanError` with code `PAYLOAD_TOO_LARGE` (HTTP 413). TCP additionally
rejects on the *declared* length before reading the body
(`TcpTransport`).

Each transport also has its own body/frame cap layered on top: the
HTTP transport caps request bodies (default **10 MB**; `TransportOptions.maxRequestSize`
is typed as a human-readable size `string` such as `'10mb'`, `'512kb'`, or
`'1024b'` in `transport/types.ts`, though `server.ts` also parses numeric bytes
at runtime), and WebSocket has its own numeric
`maxPayload` (`websocket/types.ts`). There is no `maxPayloadBytes`
option.

For larger transfers (file uploads, bulk data), use:

- **Streaming methods** — yield chunks instead of one big array.
- **Out-of-band transfer** — pass a URL or storage key over Netron;
  fetch/upload bytes via a separate HTTP path.

## Round-trip type fidelity {#round-trip-type-fidelity}

The common codecs encode a `Date` as epoch milliseconds, a `BigInt` as decimal
digits and a `Map` as a pair count followed by encoded keys and values.
`undefined` has its own extension. A field set to `undefined` stays present
after decoding and is distinguishable from a missing field or `null`.

Use plain records for application data. A custom class needs a registered
codec to recreate an instance. Function values and cyclic graphs cannot be
transferred as ordinary records.

## Performance {#performance}

Measure the encode and decode costs on representative requests and responses.
If a response carries unused fields, project the result before encoding it.
For collections that exceed the transport's packet limit, return a stream.
[Package benchmarks](../../utilities/msgpack.md#performance)

## Anti-patterns {#anti-patterns}

- **Sending entire DB rows.** Repository fetch returns a row with
  every column; the client needs three of them. Project to a smaller
  shape on the server.
- **String IDs as `BigInt`.** msgpack `BigInt` encoding is a
  string conversion both ways. If the value fits in a `Number`
  (within `Number.isSafeInteger`), use `number`; if it's a 64-bit DB ID, use `string`.
- **Encoding errors as plain objects.** Strips `TitanError` structure, `code`,
  and `name`. Throw `TitanError` (or its subclasses) so the codec preserves
  `name`, `code`, `details`, and own enumerable fields (discriminate by `e.code`
  or `e.name` on the receiving side).
