---
sidebar_position: 5
id: "ja/utilities/msgpack"
slug: "/ja/docs/utilities/msgpack"
title: "msgpack シリアライザー"
description: "バイナリ RPC 値のエンコード、JavaScript 型の登録、および MessagePack フレームの読み取りを行います。"
locale: "ja"
canonicalId: "utilities/msgpack"
canonicalSha256: "d6ee5bd6278b38d0"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron は、RPC の引数と結果をエンコードするためにこのパッケージを使用します。デフォルトのシリアライザーはプレーンデータを処理し、`Date`、`Map`、`Set`、`BigInt` などの JavaScript の値に対する拡張コーデックを提供します。

## ワイヤーフォーマットの選択 {#why-messagepack-not-json}

ピアがバイナリペイロードを想定している場合や、双方のピアが拡張コーデックを共有している場合は MessagePack を使用します。JSON は、人間が読みやすい設定ファイル、ログ、および HTTP クライアントに適しています。異なる言語間の境界では、日付、整数、拡張値の表現方法について相手側のエンドポイントと合意しておいてください。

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

## 組み込みのネイティブ型 {#built-in-native-types}

| 型 | 拡張 ID | 備考 |
| ---- | ------ | ----- |
| `Error`（サブクラスを含む） | 126 | name + stack + message + カスタムの独自フィールド |
| `Date` | 125 | uint64 ミリ秒エポック |
| `Map<K, V>` | 124 | キーにはエンコード可能な任意の型を使用可能 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | ソース + フラグ |
| `BigInt` | 120 | 任意精度（文字列としてエンコード） |
| `Long` | 119 | `long` ライブラリによる 64 ビット整数 |
| `Buffer` | bin フォーマット | エンコーダーへのバイナリ入力。デコーダーは `Uint8Array` ビューからもエンコード済みバイト列を読み取ります。 |

インポート時に `registerCommonTypesFor()` によってデフォルトの `serializer` に登録されるため、`encode`/`decode` でそのまま扱えます。

## カスタム拡張 {#custom-extensions}

一意の ID を使って独自の型を `Serializer` に登録できます。ユーザー定義型には **1–99** を使用します（100–109 は Netron 用に予約、110–118 は内部型用に予約、119–126 は上記の組み込み型用です。有効範囲は 0–127 です）。`encode` コールバックは**渡されたバッファーに書き込み**、`decode` はそこから読み取ります。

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

空の `new Serializer()` は何も登録されていない状態で始まるため、ネイティブ型も必要な場合は `registerCommonTypesFor` を呼び出してください。受信側でも型を正しくデコードするために同じ登録が必要です。

## メッセージの読み取り {#safe-decoding--trydecode}

`tryDecode` は先頭の値を読み取り、`{ value, bytesConsumed }` を返します。ここで `bytesConsumed` は、そのエンコードされた値の正確なバイト長です。入力が不完全な場合やデコードエラーが発生した場合は `null` を返します。完全なフレームに対してエラーをスローさせたい場合は `decode` を使用してください。呼び出し間では呼び出し元が入力バッファーを所有し、`subarray(message.bytesConsumed)` で残りのバイト列をスライスできます。この例では境界が分かりやすいように 2 つの完全なメッセージを使用しています。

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

トップレベルの `decode` および `tryDecode` ヘルパーは、`SmartBuffer` の現在の読み取りオフセットも考慮します。読み取り時に `SmartBuffer` のカーソルをその場で進めたい場合は、`serializer.decode(cursor)` を使用してください。

## パフォーマンスの計測 {#performance}

デプロイするペイロードとランタイム環境でベンチマークを行ってください。短い RPC リクエスト、大規模なコレクション、登録済みの拡張型では異なるコードパスが実行されます。このパッケージはエンコードとデコードを別々に比較します。ビルド済みの Omni チェックアウトから以下を実行します。

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

デコードの計測には事前にエンコードされた入力が使用されます。2 つのリビジョンを比較する際は、Node のバージョン、ワークロード、出力サイズを記録してください。

## エラーのラウンドトリップ {#error-round-trips}

`Error`（およびその標準サブクラス）は組み込みの拡張型 126 ハンドラーによってエンコードされ、`name`、`message`、`stack`、および任意のカスタムの**独自（own）**フィールドがすべて保持されます。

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

サーバー側のスタック文字列も保持されるため、分散デバッグに有用です。コンストラクターは**組み込み**エラークラスの小さなテーブル（`Error`、`TypeError`、`RangeError`、`SyntaxError`、`ReferenceError`、`EvalError`、`URIError`）と照合される点に注意してください。`class FooError extends Error` のようなカスタムクラスはデータと `.name` を往復させますが、デコード時は `FooError` ではなくプレーンな `Error` として復元されます。`Serializer` に `registerError` メソッドはありません。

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

型付きの `writeXxx` / `readXxx` メソッド（UInt8/Int8、16/32 ビット BE、`long` による 64 ビット BE、float/double）に加え、`toBuffer()`、`getRemainingBuffer()`、および静的コンストラクターの `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()` を提供します。自動的に拡張されるため、事前のサイズ指定は不要です。

## API サーフェス {#api-surface}

| エクスポート | 用途 |
| --- | --- |
| `encode(value)` | 共有のデフォルトシリアライザーで 1 つの値をエンコードします。 |
| `decode(bytes)` | 値を読み取るか、デコードエラーをスローします。 |
| `tryDecode(bytes)` | 値とその正確な `bytesConsumed` を読み取るか、`null` を返します。[メッセージの読み取り](#safe-decoding--trydecode)を参照してください。 |
| `serializer` | 共有シリアライザーとその登録済み拡張にアクセスします。 |
| `Serializer` | この名前付きエクスポートを使用して独立したコーデックレジストリを作成します。 |
| `registerCommonTypesFor(instance)` | パッケージの一般的な JavaScript 拡張をインスタンスに登録します。 |
| `SmartBuffer` | バイト列の構築または読み取りを行います。`@omnitron-dev/msgpack/smart-buffer` からインポートしてください。 |

## スタック内での利用箇所 {#where-its-used-in-the-stack}

Titan の Netron パケットシリアライザーと Netron ブラウザー クライアントは、それぞれピアと共有するコーデックを用いて `Serializer` を構成します。パケットレイヤーではサービス参照と型付きエラーも定義されています。[Netron シリアライゼーション](../titan/netron/serialization.md)

## ワイヤー互換性 {#spec-compliance}

プレーンオブジェクトは自身の列挙可能な文字列キーをエンコードします。15 ペアまでは `fixmap`、16 から 65,535 ペアまでは `map16`、それより大きいオブジェクトは `map32` を使用します。双方向テストでは `@msgpack/msgpack` との間で 65,535、65,536、70,000 ペアを検証しています。[MessagePack map フォーマット](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript の `Map` は拡張 ID 124 を使用し、キーの型を保持します。別の実装を使用するピアでは、Omnitron の拡張値に対応するコーデックが必要です。

## JSON との使い分け {#when-to-use-vs-json}

| MessagePack を使う場合 | JSON を使う場合 |
| --------------- | -------- |
| 型のラウンドトリップが必要な RPC | ブラウザーでデバッグ可能な HTTP API |
| サイズが重要なストレージ | 設定ファイル |
| バイナリが多いペイロード | 人間が読めるログ |
| 構造を保持した言語間通信 | Web 標準（REST、GraphQL） |

Omnitron 自体においては、ワイヤー層に MessagePack、設定および人間による確認層に JSON を使用します。

## 関連項目 {#see-also}

- [Netron トランスポート](../frontend/netron/transports.md) — デフォルトのワイヤーフォーマットとして本パッケージを使用します
- [common](./common.md) — 関連ユーティリティ
- [eventemitter](./eventemitter.md) — titan-events で併用されます
