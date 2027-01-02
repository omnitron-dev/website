---
sidebar_position: 7
id: "ja/titan/netron/serialization"
slug: "/ja/docs/titan/netron/serialization"
title: "シリアライゼーション"
description: "ワイヤーフォーマットとしての msgpack — 型、カスタムコーデック、オーバーライドの基準。"
locale: "ja"
canonicalId: "titan/netron/serialization"
canonicalSha256: "b6b74bf242bc5228"
---

# シリアライゼーション {#serialization}

Netron は `@omnitron-dev/msgpack` を使用して RPC の引数、結果、およびエラーをエンコードします。
プレーンな値には MessagePack のワイヤーフォーマットが使用されます。JavaScript の型および Netron サービス参照には、双方のピアで合意された拡張コードが使用されます。Titan と Netron ブラウザクライアントは、これらの値に対して同じワイヤーコントラクトを設定します。
[MessagePack とワイヤー互換性](../../utilities/msgpack.md#spec-compliance)

## シリアライザーがネイティブに処理する型 {#what-the-serializer-handles-natively}

| 型 | ワイヤー形式 |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | 拡張 0（1 バイトのゼロを含む） |
| `boolean` | true / false |
| `number` | int (8/16/32/64) または float (32/64) |
| `string` | 長さプレフィックス付き utf-8 |
| `Buffer` | bin（生バイト列） |
| プレーンオブジェクト | map |
| 配列 | array |

それ以外の型（`Date`、`BigInt`、`Map`、`Set`、カスタムクラスなど）は、後述の*登録済み型*（registered types）を通じて処理されます。

## Titan が標準で提供する登録済み型 {#registered-types-titan-ships}

登録済み（「拡張」）型とは、1 バイトのコードと `encode`/`decode` コールバックのペアです。コードは 1 バイト（`0..127`）であり、登録マップ（`packages/msgpack/src/index.ts` の `registerCommonTypesFor`）ではその範囲を次のように区分しています。

- **`119..126`** — 標準ライブラリ / ランタイム型（共通型の登録）。
- **`110..118`** — 予約済み（`TitanError` は Titan のワイヤーレイヤーによって `110` に登録されています）。
- **`100..109`** — Netron 独自のプロキシ / ストリーム配線用。
- **`1..99`** — 独自のカスタム型用に解放されています。

`registerCommonTypesFor`（`packages/msgpack/src/index.ts`）によって登録される共通型は次のとおりです。

| 型 | コード | ワイヤー形式 |
| ------- | ----- | --------------------------------------------------------------- |
| `Long` | `119` | unsigned フラグ + 64 ビット整数（`long` パッケージ） |
| `BigInt` | `120` | 10 進数文字列としてエンコード |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | サイズプレフィックス + 各値 |
| `Map` | `124` | サイズプレフィックス + 各 `key`、`value` |
| `Date` | `125` | `UInt64` としてのエポックミリ秒（ISO 形式ではない） |
| `Error` | `126` | 標準エラー ID + `name` / `stack` / `message` + 独自のカスタムフィールド |

（`122` は予約済みであり未使用です。）

残りは Titan ワイヤーレイヤー（`packages/titan/src/netron/packet/serializer.ts`）が登録します。

| 型 | コード | 備考 |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError` | `110` | 構造化された `TitanError`（`name`、`code`、`details`、および独自フィールドを保持。デコード時は基底の `TitanError` プロトタイプ） |
| `Definition` | `109` | サービス定義メタデータ（内部用） |
| `Reference` | `108` | サービス参照（内部プロキシ配線用） |
| `StreamReference` | `107` | ストリームハンドル（内部用。[ストリーミング](./streaming.md)を参照） |

`TitanError`（コード `110`）により、型付きエラーが損なわれることなくワイヤー越しに転送されます。`TitanError` は `Error` を継承しているため、より具体的なコーデックが優先されるよう、汎用的な `Error` ハンドラー（`126`）よりも先にハンドラーがチェックされる目的で、共通型よりも**前に**（`packages/titan/src/netron/packet/serializer.ts`）登録されています。デコード時には、元の `name`、`code`、`message`、トレーシングフィールド、`cause` チェーン、およびサブクラス固有の列挙可能フィールド（`serviceId`、`requiredPermission`、`retryAfter` など）を保持した基底の `TitanError` を再構築します。サブクラスの `instanceof` プロトタイプはワイヤー越しに復元されないため、受信側では `e.code`（または `e.name`）で分岐する必要があります。サーバー内部のパスが漏洩するのを防ぐため、スタックトレースは**デフォルトでワイヤー上では省略されます**（`packages/titan/src/netron/packet/serializer.ts` の `includeStackTraces`、セキュリティポリシー T#38）。内部診断用に `netron/packet/serializer.ts` には内部ヘルパーの `getSerializerErrorOptions()` と `setSerializerErrorOptions({ includeStackTraces: true })` が存在しますが、`v0.4.51` の `@omnitron-dev/titan/netron` からは再エクスポートされていません。

## カスタム型 {#custom-types}

受信側でもクラスの同一性を維持したままドメイン型として送信したい場合は、共有の `serializer` に型を登録します。シグネチャは**位置引数**（positional）です。

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`、`packages/msgpack/src/serializer.ts`）。`typeCode` は `0..127` の範囲でなければならず、範囲外の場合は `register` が `RangeError` をスローします。上記の表のとおり `100..126` は予約されているため、ユーザー領域である **`1..99`** から選択してください。`encode` コールバックは `(value, buf) => void` であり、`decode` コールバックは再構築された値を返します。`buf` は `SmartBuffer` です。`serializer.encode(field, buf)` でフィールドを書き込み、**同じ順序**で `serializer.decode(buf)` を使って読み戻します（あるいは、組み込みの `Date` コーデックが `writeUInt64BE`/`readUInt64BE` を使用しているように、バッファーの型付きプリミティブを直接使用します）。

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

双方のピアが、拡張コードおよびそのフィールドの順序とエンコーディングについて合意している必要があります。各ピアはそのコードを独自のコンストラクタにバインドできます。片側しか登録していない場合、またはコードが異なる場合、受信側は値を再構築できません。

## カスタムコーデックを使うべきではない場合 {#when-not-to-use-a-custom-codec}

- **JSON 形状のデータの場合。** プレーンオブジェクトや配列はネイティブにシリアライズされます。`User` や `Order` に対してカスタムコーデックを作成しても、セマンティクスは変わらずオーバーヘッドが増えるだけです。
- **一度きりの型の場合。** カスタムコーデックはインフラストラクチャです。ある型を使用するのが 1 つのメソッドだけであるなら、プレーンオブジェクトを送信して相手側で再構築してください。
- **ピアが独立して更新される場合。** 受信側は未知の拡張コードを受け取ると例外をスローします。新しい拡張を送信する前に、必ず読み取り側を先に導入してください。

## ペイロード制限 {#payload-limits}

デフォルトのパケット上限は **16 MiB**（`netron/packet/index.ts` の `DEFAULT_MAX_PACKET_SIZE`）であり、`maxPacketSize` オプション（`netron/transport/types.ts` の `maxPacketSize`）を通じてトランスポートごとに上書きできます。この上限は msgpack デコーダーが実行される**前**に `decodePacket` 内でチェックされるため（同ファイル内の `decodePacket`）、過大なフレームによって同サイズの一時領域が割り当てられ、ホストが OOM（メモリ不足）になるのを防ぎます。上限を超えると、デコード時にコード `PAYLOAD_TOO_LARGE`（HTTP 413）を持つ `TitanError` がスローされます。さらに TCP では、ボディを読み取る前に*宣言された*長さの時点で拒否されます（`TcpTransport`）。

各トランスポートには、その上に独自のボディ / フレーム上限も設定されています。HTTP トランスポートはリクエストボディに上限を設けており（デフォルトは **10 MB**。`transport/types.ts` では `TransportOptions.maxRequestSize` は `'10mb'`、`'512kb'`、`'1024b'` のような人間が読めるサイズの `string` として型定義されていますが、`server.ts` では実行時に数値のバイト数も解析します）、WebSocket には独自の数値型の `maxPayload`（`websocket/types.ts`）があります。なお、`maxPayloadBytes` というオプションはありません。

より大きな転送（ファイルアップロード、バルクデータなど）には、以下を使用してください。

- **ストリーミングメソッド** — 1 つの巨大な配列ではなくチャンクを yield します。
- **アウトオブバンド転送** — Netron 経由で URL またはストレージキーを渡し、バイト列の取得・アップロードは別の HTTP パスで行います。

## ラウンドトリップにおける型の忠実性 {#round-trip-type-fidelity}

共通コーデックは、`Date` をエポックミリ秒として、`BigInt` を 10 進数として、`Map` をペア数に続いてエンコードされたキーと値としてエンコードします。`undefined` には独自の拡張が割り当てられています。`undefined` が設定されたフィールドはデコード後も存在したままになり、欠落したフィールドや `null` と区別できます。

アプリケーションデータにはプレーンなレコードを使用してください。カスタムクラスのインスタンスを再生成するには、登録されたコーデックが必要です。関数値および循環グラフは、通常のレコードとして転送することはできません。

## パフォーマンス {#performance}

代表的なリクエストとレスポンスでエンコードおよびデコードのコストを測定してください。レスポンスに未使用のフィールドが含まれている場合は、エンコードする前に結果を射影（プロジェクション）してください。トランスポートのパケット制限を超えるコレクションの場合は、ストリームを返してください。
[パッケージベンチマーク](../../utilities/msgpack.md#performance)

## アンチパターン {#anti-patterns}

- **DB の行全体を送信すること。** リポジトリのフェッチがすべての列を含む行を返しても、クライアントが必要としているのはそのうちの 3 つだけという場合があります。サーバー側でより小さな形状に射影してください。
- **文字列 ID を `BigInt` として扱うこと。** msgpack の `BigInt` エンコーディングは双方向で文字列変換を行います。値が `Number` に収まる場合（`Number.isSafeInteger` の範囲内）は `number` を使用し、64 ビットの DB ID である場合は `string` を使用してください。
- **エラーをプレーンオブジェクトとしてエンコードすること。** これにより `TitanError` の構造、`code`、および `name` が失われます。コーデックが `name`、`code`、`details`、および独自の列挙可能フィールドを保持できるように `TitanError`（またはそのサブクラス）をスローしてください（受信側では `e.code` または `e.name` で判別します）。
