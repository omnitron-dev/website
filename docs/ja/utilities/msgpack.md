---
sidebar_position: 5
id: "ja/utilities/msgpack"
slug: "/ja/docs/utilities/msgpack"
title: "msgpack ユーティリティ"
description: "バイナリ RPC 値のエンコード、JavaScript 型の登録、MessagePack フレームの読み取りを行います。"
locale: "ja"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron は RPC の引数や結果をエンコードするためにこのパッケージを使用します。デフォルトのシリアライザーはプレーンデータを処理するほか、`Date`、`Map`、`Set`、`BigInt` などの JavaScript の値に対する拡張コーデックを提供します。

## ワイヤフォーマットの選択 {#why-messagepack-not-json}

ピアがバイナリペイロードを期待している場合や、双方のピアが拡張コーデックを共有している場合は MessagePack を使用してください。JSON は人間が読みやすい設定ファイル、ログ、および HTTP クライアントに適しています。異なる言語間の境界を越える場合は、日付、整数、および拡張値の表現方法について相手側のエンドポイントと合意しておく必要があります。

## クイックスタート {#quick-start}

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

デフォルトのシリアライザーには、この例で使用されている拡張型が登録されています。

## 組み込みネイティブ型 {#built-in-native-types}

| 型 | 拡張 ID | 備考 |
| ---- | ------ | ----- |
| `Error`（サブクラスを含む） | 126 | name + stack + message + カスタム独自フィールド |
| `Date` | 125 | uint64 ミリ秒エポック |
| `Map<K, V>` | 124 | キーにはエンコード可能な任意の型を使用可能 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | ソース + フラグ |
| `BigInt` | 120 | 任意精度（文字列としてエンコード） |
| `Long` | 119 | `long` ライブラリによる 64 ビット整数 |
| `Buffer` | bin 形式 | エンコーダーへのバイナリ入力。デコーダーは `Uint8Array` ビューからもエンコード済みバイトを読み取ります。 |

インポート時にデフォルトの `serializer` に対して `registerCommonTypesFor()` によって登録されるため、`encode`/`decode` は特別な設定なしにこれらを処理できます。

## カスタム拡張 {#custom-extensions}

一意の ID を使って `Serializer` に独自の型を登録します。ユーザー型には **1–99** を使用します（100–109 は Netron 用、110–118 は内部型用、119–126 は上記の組み込み型用に予約されており、有効範囲は 0–127 です）。`encode` コールバックは**提供されたバッファーに書き込み**、`decode` はそこから読み取ります。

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

空の `new Serializer()` から始める場合、ネイティブ型も必要であれば `registerCommonTypesFor` を呼び出してください。クラスコンストラクターではなくカスタム述語チェックが必要な値には、`serializer.registerEncoder(id, check, encode)` と `serializer.registerDecoder(id, decode)` を組み合わせて使用します。`SmartBuffer` に書き込んで `void` を返す `register()` の `encode(obj, buf)` とは異なり、`registerEncoder` の `encode(obj)` コールバックはエンコードされたペイロードバイトを含む **`Buffer` を返す**必要がある点に注意してください。受信側でも同じ型を正しくデコードするために同一の登録が必要です。

## メッセージの読み取り {#safe-decoding--trydecode}

`tryDecode` は最初の値を読み取り、`{ value, bytesConsumed }` を返します。ここで `bytesConsumed` はエンコードされたその値の正確なバイト長です。入力が不完全な場合やデコードエラーが発生した場合は `null` を返します。完全なフレームに対してエラーをスローさせる必要がある場合は `decode` を使用してください。呼び出し間の入力バッファーは呼び出し側が所有しており、`subarray(message.bytesConsumed)` で残りのバイト列をスライスできます。次の例では、境界がわかるように 2 つの完全なメッセージを使用しています。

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

トップレベルの `decode` および `tryDecode` ヘルパーは、`SmartBuffer` の現在の読み取りオフセットも尊重します。読み取りながら `SmartBuffer` のカーソルをその場で進めたい場合は `serializer.decode(cursor)` を使用してください。

## パフォーマンスの計測 {#performance}

デプロイするペイロードとランタイムでベンチマークを行ってください。短い RPC リクエスト、大規模なコレクション、登録済みの拡張型ではそれぞれ異なるパスが実行されます。このパッケージはエンコードとデコードを別々に比較します。ビルド済みの Omni チェックアウトから以下を実行します。

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

デコードの計測には事前にエンコードされた入力を使用します。2 つのリビジョンを比較する際は、Node のバージョン、ワークロード、および出力サイズを記録してください。

## エラーのラウンドトリップ {#error-round-trips}

`Error`（およびその標準サブクラス）は組み込みの拡張型 126 ハンドラーによってエンコードされ、`name`、`message`、`stack`、および任意のカスタム**独自**フィールドがすべて保持されます。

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

サーバー側のスタック文字列が保持されるため、分散環境でのデバッグに役立ちます。なお、コンストラクターは**組み込み**エラークラス（`Error`、`TypeError`、`RangeError`、`SyntaxError`、`ReferenceError`、`EvalError`、`URIError`）の小さなテーブルと照合されます。カスタムの `class FooError extends Error` はデータと `.name` をラウンドトリップで保持しますが、デコード後は `FooError` ではなくプレーンな `Error` として復元されます。`Serializer` には `registerError` メソッドはありません。

## SmartBuffer {#smartbuffer}

`./smart-buffer` サブパスからエクスポートされる、内部の自動拡張バッファービルダーです。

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

型付きの `writeXxx` / `readXxx` メソッド（UInt8/Int8、16/32 ビット BE、`long` を介した 64 ビット BE、float/double）、カーソルおよびバッファーヘルパー（`roffset`、`woffset`、`length`、`skipRead`、`slice`、`toString`、`write`）、`toBuffer()`、`getRemainingBuffer()`、および静的コンストラクター `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()` を提供します。自動的に拡張されるため、事前のサイズ指定は不要です。

## API 一覧 {#api-surface}

| エクスポート | 用途 |
| --- | --- |
| `encode(value)` | 共有デフォルトシリアライザーで 1 つの値をエンコードします。 |
| `decode(bytes)` | 値を読み取るか、デコードエラーをスローします。 |
| `tryDecode(bytes)` | 値とその正確な `bytesConsumed` を読み取るか、`null` を返します。[メッセージの読み取り](#safe-decoding--trydecode)を参照してください。 |
| `serializer` | 共有シリアライザーとその登録済み拡張にアクセスします。 |
| `Serializer` | この名前付きエクスポートを使用して独立したコーデックレジストリを作成します。 |
| `registerCommonTypesFor(instance)` | パッケージの一般的な JavaScript 拡張をインスタンスに登録します。 |
| `SmartBuffer` | バイト列を構築または読み取ります。`@omnitron-dev/msgpack/smart-buffer` からインポートします。 |

## スタック内での利用箇所 {#where-its-used-in-the-stack}

Titan の Netron パケットシリアライザーと Netron ブラウザークライアントは、それぞれピアと共有するコーデックで `Serializer` を構成します。パケット層ではサービス参照と型付きエラーも定義されています。[Netron シリアライズ](../titan/netron/serialization.md)

## ワイヤ互換性 {#spec-compliance}

プレーンオブジェクトはその独自の列挙可能な文字列キーをエンコードします。最大 15 ペアまでは `fixmap`、16 から 65,535 までは `map16`、それより大きいオブジェクトでは `map32` が使用されます。双方向テストでは、`@msgpack/msgpack` を用いて 65,535、65,536、70,000 ペアのケースをカバーしています。[MessagePack map formats](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript の `Map` は拡張 124 を使用し、キーの型を保持します。別の実装を使用するピアでは、Omnitron の拡張値に対応するコーデックが必要です。

## JSON との使い分け {#when-to-use-vs-json}

| MessagePack を使用するケース | JSON を使用するケース |
| --------------- | -------- |
| 型をラウンドトリップで保持する必要がある RPC | ブラウザーでデバッグ可能な HTTP API |
| サイズが重要となるストレージ | 設定ファイル |
| バイナリ中心のペイロード | 人間が読みやすいログ |
| 構造を保持した言語間連携 | Web 標準（REST、GraphQL） |

Omnitron 自体では、ワイヤ通信に MessagePack を、設定や人間による検査レイヤーに JSON を使用しています。

## 関連項目 {#see-also}

- [Netron トランスポート](../frontend/netron/transports.md) — デフォルトのワイヤフォーマットとしてこれを使用します
- [common](./common.md) — 関連ユーティリティ
- [eventemitter](./eventemitter.md) — titan-events で併用されます
