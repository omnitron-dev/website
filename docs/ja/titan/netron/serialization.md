---
sidebar_position: 7
id: "ja/titan/netron/serialization"
slug: "/ja/docs/titan/netron/serialization"
title: "シリアライゼーション"
description: "ワイヤーフォーマットとしての msgpack — 型、カスタムコーデック、オーバーライドの判断基準。"
locale: "ja"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# シリアライゼーション {#serialization}

Netron は RPC の引数、結果、およびエラーを `@omnitron-dev/msgpack` でエンコードします。
プレーンな値には MessagePack ワイヤーフォーマットが使用されます。JavaScript の型および Netron サービス参照には、双方のピアで合意された拡張コードが使用されます。Titan と Netron ブラウザー・クライアントは、これらの値に対して同じワイヤーコントラクトを設定します。
[MessagePack とワイヤー互換性](../../utilities/msgpack.md#spec-compliance)

## シリアライザーがネイティブで扱う型 {#what-the-serializer-handles-natively}

| 型 | ワイヤー形式 |
| --- | --- |
| `null` | nil |
| `undefined` | ゼロバイトを 1 つ含む拡張コード 0 |
| `boolean` | true / false |
| `number` | int（8/16/32/64）または float（32/64） |
| `string` | 長さプレフィックス付き utf-8 |
| `Buffer` | bin（生バイト列） |
| プレーンオブジェクト | map |
| 配列 | array |

これ以外の型（`Date`、`BigInt`、`Map`、`Set`、カスタムクラスなど）は、後述の *登録済み型（registered types）* を通じて処理されます。

## Titan が同梱する登録済み型 {#registered-types-titan-ships}

登録済み（「拡張」）型は、1 バイトのコードと `encode`/`decode` コールバックのペアです。コードは `0..127` の 1 バイトであり、登録マップ（`packages/msgpack/src/index.ts` の `registerCommonTypesFor`）はこの範囲を次のように区分しています。

- **`119..126`** — 標準ライブラリ / ランタイムの型（共通型の登録）。
- **`110..118`** — 予約領域（`TitanError` は Titan ワイヤーレイヤーによって `110` に登録されています）。
- **`100..109`** — Netron 独自のプロキシ / ストリーム配線用。
- **`1..99`** — ユーザー独自のカスタム型用に開放されています。

`registerCommonTypesFor`（`packages/msgpack/src/index.ts`）によって登録される共通型は次のとおりです。

| 型 | コード | ワイヤー形式 |
| --- | --- | --- |
| `Long` | `119` | 符号なしフラグ + 64 ビット整数（`long` パッケージ） |
| `BigInt` | `120` | 10 進文字列としてエンコード |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | サイズプレフィックス + 各値 |
| `Map` | `124` | サイズプレフィックス + 各 `key`、`value` |
| `Date` | `125` | `UInt64` としてのエポックミリ秒（ISO ではない） |
| `Error` | `126` | 標準エラー ID + `name` / `stack` / `message` + 独自のカスタムフィールド |

（`122` は予約済みであり、未使用です。）

Titan ワイヤーレイヤー（`packages/titan/src/netron/packet/serializer.ts`）は残りを登録します。

| 型 | コード | 備考 |
| --- | --- | --- |
| `TitanError` | `110` | クラスとコードを保持した完全な構造化エラー |
| `Definition` | `109` | サービス定義メタデータ（内部用） |
| `Reference` | `108` | サービス参照（内部プロキシ配線用） |
| `StreamReference` | `107` | ストリームハンドル（内部用。[ストリーミング](./streaming.md) を参照） |

`TitanError`（コード `110`）は、型付きエラーを損なうことなくワイヤー越しに伝送するための仕組みです。これは汎用的な `Error` ハンドラー（`126`）よりも先に自身のハンドラーがチェックされるようにするため、まさに共通型**よりも前**に登録されています（`packages/titan/src/netron/packet/serializer.ts`）。`TitanError` は `Error` を継承しているため、より具体的なコーデックが優先されなければなりません。デコード時には、`code`、`message`、トレーシングフィールド、`cause` チェーン、およびサブクラス固有のフィールド（`serviceId`、`requiredPermission`、`retryAfter` など）を備えた対応するエラーが再構築されます。スタックトレースはサーバー内部のパスが漏洩するのを防ぐため、**デフォルトではワイヤー上で省略されます**（`packages/titan/src/netron/packet/serializer.ts` の `includeStackTraces`、セキュリティポリシー T#38）。開発ツールでは `getSerializerErrorOptions()` および `setSerializerErrorOptions({ includeStackTraces: true })` を使用して確認またはオプトインできます。

## カスタム型 {#custom-types}

受信側でもクラス同一性を保持したままドメイン型として送信したい場合は、共有の `serializer` に型を登録します。シグネチャは**位置引数**です。

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`、`packages/msgpack/src/serializer.ts`）。`typeCode` は `0..127` の範囲でなければならず、範囲外の場合は `register` が `RangeError` をスローします。`100..126` は予約されているため（上記の表を参照）、**`1..99`** のユーザー領域からコードを選択してください。`encode` コールバックは `(value, buf) => void` であり、`decode` コールバックは再構築された値を返します。`buf` は `SmartBuffer` です。`serializer.encode(field, buf)` でフィールドを書き込み、**同じ順序**で `serializer.decode(buf)` を使用して読み戻します（または、組み込みの `Date` コーデックが `writeUInt64BE`/`readUInt64BE` で行っているように、バッファーの型付きプリミティブを直接使用します）。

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

双方のピアは、拡張コードとフィールドの順序およびエンコーディングについて合意している必要があります。各ピアはそのコードを自身のコンストラクターにバインドできます。片側しか登録していない場合やコードが異なる場合、受信側は値を再構築できません。

## カスタムコーデックを使うべきではない場合 {#when-not-to-use-a-custom-codec}

- **JSON 形式のデータの場合。** プレーンオブジェクトと配列はネイティブにシリアライズされます。`User` や `Order` に対するカスタムコーデックは、セマンティクスを変えることなくオーバーヘッドを追加するだけです。
- **一度限りの型の場合。** カスタムコーデックはインフラストラクチャです。ある型を使用するメソッドが 1 つだけであれば、単にプレーンオブジェクトを送信し、反対側で再構築してください。
- **ピアが独立して更新される場合。** 受信側は未知の拡張コードを受け取るとスローします。新しい拡張を送信する前に、まずリーダー側を導入してください。

## ペイロード制限 {#payload-limits}

デフォルトのパケット上限は **16 MiB**（`netron/packet/index.ts` の `DEFAULT_MAX_PACKET_SIZE`）であり、トランスポートごとに `maxPacketSize` オプション（`netron/transport/types.ts` の `maxPacketSize`）でオーバーライドできます。この制限は msgpack デコーダーが実行される**前**に `decodePacket` 内でチェックされるため（同じファイル内の `decodePacket`）、過大なフレームによって同サイズの一時領域が割り当てられホストが OOM になるのを防ぎます。制限を超えた場合、デコードはコード `PAYLOAD_TOO_LARGE`（HTTP 413）の `TitanError` をスローします。TCP はさらに、本体を読み取る前に*宣言された*長さに基づいて拒否します（`TcpTransport`）。

各トランスポートには、その上に独自のボディ / フレーム上限も重ねられています。HTTP トランスポートはリクエストボディを制限します（デフォルトは **10 MB**。パブリックオプション `maxRequestSize` はバイト数の `number` または `'10mb'` のような人間が読める文字列を受け取ります — `transport/types.ts`）。また WebSocket には独自の数値型の `maxPayload`（`websocket/types.ts`）があります。`maxPayloadBytes` というオプションはありません。

より大きなデータ転送（ファイルアップロードやバルクデータ）には、次の方法を使用してください。

- **ストリーミングメソッド** — 1 つの大きな配列ではなくチャンクを yield します。
- **アウトオブバンド転送** — Netron 経由で URL またはストレージキーを渡し、バイト列の取得 / アップロードは別の HTTP パスで行います。

## ラウンドトリップでの型の忠実性 {#round-trip-type-fidelity}

共通コーデックは、`Date` をエポックミリ秒、`BigInt` を 10 進数の数字列、`Map` をペア数に続いてエンコードされたキーと値としてエンコードします。`undefined` には独自の拡張コードがあります。`undefined` が設定されたフィールドはデコード後も存在し続け、欠損フィールドや `null` と区別できます。

アプリケーションデータにはプレーンなレコードを使用してください。カスタムクラスのインスタンスを再生成するには登録済みコーデックが必要です。関数値や循環グラフは通常のレコードとして転送できません。

## パフォーマンス {#performance}

代表的なリクエストおよびレスポンスでエンコードとデコードのコストを計測してください。レスポンスに使用されないフィールドが含まれている場合は、エンコードする前に結果を射影（project）してください。トランスポートのパケット制限を超えるコレクションについては、ストリームを返してください。
[パッケージのベンチマーク](../../utilities/msgpack.md#performance)

## アンチパターン {#anti-patterns}

- **DB の行全体を送信する。** リポジトリのフェッチはすべてのカラムを含む行を返しますが、クライアントが必要としているのはそのうちの 3 つだけです。サーバー側でより小さな形式に射影してください。
- **文字列 ID を `BigInt` として扱う。** msgpack の `BigInt` エンコーディングは双方向で文字列変換を伴います。値が `Number`（`Number.isSafeInteger` の範囲内）に収まる場合は `number` を使用し、64 ビットの DB ID である場合は `string` を使用してください。
- **エラーをプレーンオブジェクトとしてエンコードする。** クラスの同一性が失われます。`TitanError` のサブクラスを使用してください。フレームワークのコーデックがそれらを保持します。
