---
sidebar_position: 7
id: "ja/titan/netron/serialization"
slug: "/ja/docs/titan/netron/serialization"
title: "シリアライゼーション"
description: "ワイヤーフォーマットとしての msgpack — 型、カスタムコーデック、オーバーライドすべきタイミング。"
locale: "ja"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4c0302eaa8e53169"
---

# シリアライゼーション {#serialization}

Netron は RPC の引数、結果、およびエラーを `@omnitron-dev/msgpack` でエンコードします。プレーンな値には MessagePack のワイヤーフォーマットが使用されます。JavaScript の型や Netron のサービス参照には、双方のピアで合意された拡張コードが使用されます。Titan と Netron ブラウザクライアントは、これらの値に対して同じワイヤーコントラクトを設定します。
[MessagePack とワイヤー互換性](../../utilities/msgpack.md#spec-compliance)

## シリアライザーがネイティブで処理する型 {#what-the-serializer-handles-natively}

| 型 | ワイヤー形式 |
| --- | --- |
| `null` | nil |
| `undefined` | 拡張コード 0（ゼロバイト 1 つを含む） |
| `boolean` | true / false |
| `number` | int（8/16/32/64）または float（32/64） |
| `string` | 長さプレフィックス付き utf-8 |
| `Buffer` | bin（生バイト列） |
| プレーンオブジェクト | map |
| 配列 | array |

これ以外のもの（`Date`、`BigInt`、`Map`、`Set`、カスタムクラスなど）は、以下で説明する*登録済みの型*を通じて処理されます。

## Titan が標準で提供する登録済み型 {#registered-types-titan-ships}

登録済みの（「拡張」）型は、1 バイトのコードと `encode`/`decode` コールバックのペアです。コードは 1 バイトの `0..127` であり、登録マップ（`packages/msgpack/src/index.ts` の `registerCommonTypesFor`）はこの範囲を次のように分割しています。

- **`119..126`** — 標準ライブラリおよびランタイムの型（共通型の登録）。
- **`110..118`** — 予約済み（`TitanError` は Titan ワイヤーレイヤーによって `110` に登録されています）。
- **`100..109`** — Netron 独自のプロキシおよびストリームの配線用。
- **`1..99`** — 独自のカスタム型のために自由に利用可能。

`registerCommonTypesFor`（`packages/msgpack/src/index.ts`）によって登録される共通型は次のとおりです。

| 型 | コード | ワイヤー形式 |
| --- | --- | --- |
| `Long` | `119` | 符号なしフラグ + 64 ビット整数（`long` パッケージ） |
| `BigInt` | `120` | 10 進文字列としてエンコード |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | サイズプレフィックス + 各値 |
| `Map` | `124` | サイズプレフィックス + 各 `key`、`value` |
| `Date` | `125` | `UInt64` としてのエポックミリ秒（ISO 形式ではありません） |
| `Error` | `126` | 標準エラー ID + `name` / `stack` / `message` + 独自のカスタムフィールド |

（`122` は予約済みであり未使用です。）

Titan ワイヤーレイヤー（`packages/titan/src/netron/packet/serializer.ts`）が残りの型を登録します。

| 型 | コード | 注記 |
| --- | --- | --- |
| `TitanError` | `110` | クラスとコードを保持する完全な構造化エラー |
| `Definition` | `109` | サービス定義メタデータ（内部用） |
| `Reference` | `108` | サービス参照（内部プロキシ配線用） |
| `StreamReference` | `107` | ストリームハンドル（内部用。[ストリーミング](./streaming.md)を参照） |

`TitanError`（コード `110`）は、型付きエラーをワイヤー越しにそのまま伝送できるようにする仕組みです。これは、汎用的な `Error` ハンドラー（`126`）よりも先にハンドラーがチェックされるように、共通型**よりも前**に登録されています（`packages/titan/src/netron/packet/serializer.ts`）。`TitanError` は `Error` を継承しているため、より具体的なコーデックが優先される必要があるためです。デコード時には、`code`、`message`、トレース用フィールド、`cause` チェーン、およびサブクラス固有のフィールド（`serviceId`、`requiredPermission`、`retryAfter` など）とともに、一致するエラーが再構築されます。サーバー内部のパスが漏洩するのを防ぐため、スタックトレースは**デフォルトでワイヤー上では省略されます**（`packages/titan/src/netron/packet/serializer.ts` の `includeStackTraces`、セキュリティポリシー T#38）。内部診断用に `getSerializerErrorOptions()` および `setSerializerErrorOptions({ includeStackTraces: true })` ヘルパーが `netron/packet/serializer.ts` に存在しますが、`v0.4.46` の `@omnitron-dev/titan/netron` からは再エクスポートされていません。

## カスタム型 {#custom-types}

受信側でもクラスのアイデンティティを保持したまま送信したいドメイン型については、共有の `serializer` に型を登録します。シグネチャは**位置引数**です。

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`、`packages/msgpack/src/serializer.ts`）。`typeCode` は `0..127` の範囲でなければならず、範囲外の場合は `register` が `RangeError` をスローします。`100..126` は予約されているため（上記の表を参照）、ユーザー帯域の **`1..99`** から選択してください。`encode` コールバックは `(value, buf) => void` であり、`decode` コールバックは再構築された値を返します。`buf` は `SmartBuffer` です。`serializer.encode(field, buf)` でフィールドを書き込み、**同じ順序**で `serializer.decode(buf)` を使って読み戻します（または、組み込みの `Date` コーデックが `writeUInt64BE`/`readUInt64BE` で行っているように、バッファーの型付きプリミティブを直接使用します）。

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

双方のピアが、拡張コードおよびフィールドの順序とエンコーディングについて合意している必要があります。各ピアは、そのコードを自身のコンストラクターにバインドできます。片側しか登録していない場合やコードが異なる場合、受信側は値を再構築できません。

## カスタムコーデックを使用しない方がよい場合 {#when-not-to-use-a-custom-codec}

- **JSON 形式のデータの場合。** プレーンオブジェクトや配列はネイティブにシリアライズされます。`User` や `Order` に対してカスタムコーデックを作成しても、セマンティクスを変えることなくオーバーヘッドが増えるだけです。
- **一度きりの型の場合。** カスタムコーデックはインフラストラクチャです。1 つのメソッドでしか使わない型であれば、プレーンオブジェクトを送信して反対側で再構築するだけにしてください。
- **ピアが独立して更新される場合。** 受信側は未知の拡張コードを受け取ると例外をスローします。新しい拡張を送信する前に、必ず読み取り側を先に導入してください。

## ペイロード制限 {#payload-limits}

デフォルトのパケット上限は **16 MiB**（`netron/packet/index.ts` の `DEFAULT_MAX_PACKET_SIZE`）であり、トランスポートごとに `maxPacketSize` オプション（`netron/transport/types.ts` の `maxPacketSize`）でオーバーライドできます。この上限は msgpack デコーダーが実行される**前**に `decodePacket` 内でチェックされるため（同じファイル内の `decodePacket`）、サイズ超過のフレームによって同等のスクラッチ領域が割り当てられ、ホストが OOM になるのを防ぎます。制限を超えると、デコード時にコード `PAYLOAD_TOO_LARGE`（HTTP 413）の `TitanError` がスローされます。さらに TCP では、ボディを読み取る前に*宣言された*長さに基づいて拒否します（`TcpTransport`）。

また、各トランスポートには独自のボディおよびフレームの上限も重ねて設定されています。HTTP トランスポートはリクエストボディの上限を設定しており（デフォルトは **10 MB**。公開オプション `maxRequestSize` はバイト数の `number` または `'10mb'` のような人間が読める文字列のいずれかを受け付けます — `transport/types.ts`）、WebSocket には独自の数値型の `maxPayload`（`websocket/types.ts`）があります。`maxPayloadBytes` というオプションはありません。

より大きなデータ転送（ファイルのアップロードやバルクデータ）には、以下を使用してください。

- **ストリーミングメソッド** — 1 つの巨大な配列ではなく、チャンクを順次 yield します。
- **アウトオブバンド転送** — Netron 経由で URL またはストレージキーを渡し、バイト列の取得やアップロードは別の HTTP パス経由で行います。

## ラウンドトリップにおける型の忠実性 {#round-trip-type-fidelity}

共通コーデックは、`Date` をエポックミリ秒として、`BigInt` を 10 進数の桁として、`Map` をペア数の後にエンコードされたキーと値が続く形式としてエンコードします。`undefined` には独自の拡張コードがあります。`undefined` が設定されたフィールドはデコード後も存在し続け、欠落したフィールドや `null` と区別できます。

アプリケーションデータにはプレーンなレコードを使用してください。カスタムクラスのインスタンスを再生成するには、登録されたコーデックが必要です。関数値や循環グラフは、通常のレコードとしては転送できません。

## パフォーマンス {#performance}

代表的なリクエストとレスポンスでエンコードおよびデコードのコストを測定してください。レスポンスに未使用のフィールドが含まれている場合は、エンコードする前に結果を射影（必要なフィールドのみを抽出）してください。トランスポートのパケット制限を超えるコレクションについては、ストリームを返してください。
[パッケージベンチマーク](../../utilities/msgpack.md#performance)

## アンチパターン {#anti-patterns}

- **DB の行全体を送信する。** リポジトリの取得処理がすべての列を含む行を返し、クライアントはそのうち 3 つしか必要としないような場合は、サーバー側でより小さな形式に射影してください。
- **文字列 ID を `BigInt` として扱う。** msgpack の `BigInt` エンコーディングは、エンコードとデコードの双方向で文字列変換を伴います。値が `Number`（`Number.isSafeInteger` の範囲内）に収まる場合は `number` を使用し、64 ビットの DB ID である場合は `string` を使用してください。
- **エラーをプレーンオブジェクトとしてエンコードする。** クラスのアイデンティティが失われます。`TitanError` のサブクラスを使用してください。フレームワークのコーデックがそれらを保持します。
