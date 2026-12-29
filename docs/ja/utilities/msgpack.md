---
sidebar_position: 5
id: "ja/utilities/msgpack"
slug: "/ja/docs/utilities/msgpack"
title: "msgpack パッケージ"
description: "バイナリ RPC 値のエンコード、JavaScript 型の登録、MessagePack フレームの読み取りを行います。"
locale: "ja"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron は、このパッケージを使用して RPC の引数と結果をエンコードします。デフォルトのシリアライザーはプレーンデータを処理し、`Date`、`Map`、`Set`、`BigInt` などの JavaScript 値用の拡張コーデックを提供します。

## ワイヤフォーマットの選択 {#why-messagepack-not-json}

ピアがバイナリペイロードを期待している場合、または双方のピアが拡張コーデックを共有している場合は MessagePack を使用します。JSON は、人間が読める設定ファイル、ログ、および HTTP クライアントに便利です。異なる言語間の境界では、日付、整数、拡張値の表現方法について相手側のエンドポイントと事前に合意しておいてください。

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
| `Error`（サブクラスを含む） | 126 | name + stack + message + カスタムの独自フィールド |
| `Date` | 125 | uint64 ミリ秒エポック |
| `Map<K, V>` | 124 | キーには任意のエンコード可能な型を指定可能 |
| `Set<T>` | 123 | |
| `RegExp` | 121 | ソース + フラグ |
| `BigInt` | 120 | 任意精度（文字列としてエンコード） |
| `Long` | 119 | `long` ライブラリによる 64 ビット整数 |
| `Buffer` | bin フォーマット | エンコーダーへのバイナリ入力。デコーダーも `Uint8Array` ビューからエンコードされたバイト列を読み取ります。 |

これらはインポート時に `registerCommonTypesFor()` によってデフォルトの `serializer` に登録されるため、`encode`/`decode` でそのまま扱うことができます。

## カスタム拡張 {#custom-extensions}

一意の ID を指定して独自の型を `Serializer` に登録します。ユーザー型には **1〜99** を使用します（100〜109 は Netron 用、110〜118 は内部型用、119〜126 は上記の組み込み型用に予約されています。有効範囲は 0〜127 です）。`encode` コールバックは **渡されたバッファに書き込み**、`decode` はそこから読み取ります。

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

素の `new Serializer()` は空の状態で開始されるため、ネイティブ型も必要な場合は `registerCommonTypesFor` を呼び出してください。クラスコンストラクタの代わりにカスタム述語チェックが必要な値には、`serializer.registerEncoder(id, check, encode)` と `serializer.registerDecoder(id, decode)` をペアで使用します。受信側でも、その型を正しくデコードするために同じ登録が必要です。

## メッセージの読み取り {#safe-decoding--trydecode}

`tryDecode` は最初の値を読み取り、`{ value, bytesConsumed }` を返します。ここで `bytesConsumed` はそのエンコード済み値の正確なバイト長です。入力が不完全な場合やデコードエラーが発生した場合は `null` を返します。完全なフレームに対してスローされるエラーが必要な場合は `decode` を使用してください。呼び出し元は呼び出しの間に入力バッファを所有し、`subarray(message.bytesConsumed)` で残りのバイト列をスライスできます。この例では境界がわかりやすいように 2 つの完全なメッセージを使用しています。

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

トップレベルの `decode` および `tryDecode` ヘルパーは、`SmartBuffer` の現在の読み取りオフセットも尊重します。読み取り時に `SmartBuffer` のカーソルをその場で進めたい場合は、`serializer.decode(cursor)` を使用してください。

## パフォーマンスの計測 {#performance}

実際にデプロイするペイロードとランタイムでベンチマークを行ってください。短い RPC リクエスト、大規模なコレクション、登録済みの拡張型では、それぞれ異なるコードパスが実行されます。このパッケージではエンコードとデコードを個別に比較します。ビルド済みの Omni チェックアウトから次を実行します。

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

デコードの計測では、あらかじめエンコードされた入力を使用します。2 つのリビジョンを比較する際は、Node のバージョン、ワークロード、および出力サイズを記録してください。

## Error のラウンドトリップ {#error-round-trips}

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

サーバー側のスタック文字列が保持されるため、分散デバッグに役立ちます。なお、コンストラクタは**組み込み**エラークラスの小さなテーブル（`Error`、`TypeError`、`RangeError`、`SyntaxError`、`ReferenceError`、`EvalError`、`URIError`）と照合されます。カスタムの `class FooError extends Error` はそのデータと `.name` を保持したまま往復しますが、`FooError` ではなくプレーンな `Error` としてデコードされます。`Serializer` には `registerError` メソッドはありません。

## SmartBuffer {#smartbuffer}

`./smart-buffer` サブパスからエクスポートされる、内部の自動拡張バッファビルダーです。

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

型付きの `writeXxx` / `readXxx` メソッド（UInt8/Int8、16/32 ビット BE、`long` による 64 ビット BE、float/double）、カーソル/バッファ用ヘルパー（`roffset`、`woffset`、`length`、`skipRead`、`slice`、`toString`、`write`）、`toBuffer()`、`getRemainingBuffer()`、および静的な `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()` コンストラクタを提供します。自動的に拡張されるため、事前のサイズ指定は不要です。

## API サーフェス {#api-surface}

| エクスポート | 用途 |
| --- | --- |
| `encode(value)` | 共有のデフォルトシリアライザーで 1 つの値をエンコードします。 |
| `decode(bytes)` | 値を読み取るか、デコードエラーをスローします。 |
| `tryDecode(bytes)` | 値とその正確な `bytesConsumed` を読み取るか、`null` を返します。[メッセージの読み取り](#safe-decoding--trydecode)を参照してください。 |
| `serializer` | 共有シリアライザーとその登録済み拡張にアクセスします。 |
| `Serializer` | この名前付きエクスポートで独立したコーデックレジストリを作成します。 |
| `registerCommonTypesFor(instance)` | パッケージの共通 JavaScript 拡張をインスタンスに登録します。 |
| `SmartBuffer` | バイトシーケンスの構築または読み取りを行います。`@omnitron-dev/msgpack/smart-buffer` からインポートします。 |

## 利用箇所 {#where-its-used-in-the-stack}

Titan の Netron パケットシリアライザーと Netron ブラウザークライアントは、それぞれピア間で共有するコーデックを用いて `Serializer` を構成します。パケット層では、サービス参照や型付きエラーも定義されています。[Netron シリアライズ](../titan/netron/serialization.md)

## ワイヤ互換性 {#spec-compliance}

プレーンオブジェクトは自身の列挙可能な文字列キーをエンコードします。最大 15 ペアまでは `fixmap`、16〜65,535 ペアまでは `map16`、それより大きいオブジェクトは `map32` を使用します。双方向テストでは、`@msgpack/msgpack` との間で 65,535、65,536、および 70,000 ペアを検証しています。[MessagePack map formats](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript の `Map` は拡張 124 を使用し、キーの型を保持します。別の実装を使用するピアでは、Omnitron の拡張値に対応するコーデックが必要です。

## JSON との使い分け {#when-to-use-vs-json}

| MessagePack を使う場合 | JSON を使う場合 |
| --------------- | -------- |
| 型を往復（ラウンドトリップ）させる必要がある RPC | ブラウザーでデバッグ可能な HTTP API |
| サイズが重要になるストレージ | 設定ファイル |
| バイナリを多用するペイロード | 人間が読めるログ |
| 構造を保持したクロスランゲージ通信 | Web 標準（REST、GraphQL） |

Omnitron 自体の方針としては、ワイヤ通信には MessagePack、設定および人間による検査レイヤーには JSON を使用します。

## 関連項目 {#see-also}

- [Netron トランスポート](../frontend/netron/transports.md) — デフォルトのワイヤフォーマットとしてこれを使用します
- [common](./common.md) — 関連ユーティリティ
- [eventemitter](./eventemitter.md) — titan-events で併用されます
