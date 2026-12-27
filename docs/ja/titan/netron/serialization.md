---
sidebar_position: 7
id: "ja/titan/netron/serialization"
slug: "/ja/docs/titan/netron/serialization"
title: "シリアライズ"
description: "ワイヤフォーマットとしての msgpack — 型、カスタムコーデック、オーバーライドすべき場面。"
locale: "ja"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# シリアライズ {#serialization}

Netron は、RPC の引数、結果、およびエラーを `@omnitron-dev/msgpack` でエンコードします。プレーンな値には MessagePack のワイヤフォーマットが使用されます。JavaScript の型と Netron のサービス参照には、双方のピアで合意された拡張コードが使用されます。Titan と Netron ブラウザークライアントは、これらの値に対して同じワイヤコントラクトを設定します。
[MessagePack とワイヤ互換性](../../utilities/msgpack.md#spec-compliance)

## シリアライザーがネイティブに処理する型 {#what-the-serializer-handles-natively}

| 型                   | ワイヤ形式                                |
| -------------------- | ----------------------------------------- |
| `null`               | nil                                       |
| `undefined`          | 1 バイトのゼロを含む拡張型 0              |
| `boolean`            | true / false                              |
| `number`             | 整数（8/16/32/64）または浮動小数点数（32/64） |
| `string`             | 長さプレフィックス付きの UTF-8            |
| `Buffer`             | bin（生バイト列）                         |
| プレーンオブジェクト | map                                       |
| 配列                 | array                                     |

それ以外の型（`Date`、`BigInt`、`Map`、`Set`、カスタムクラスなど）は、後述の*登録済みの型*を通じて処理されます。

## Titan が提供する登録済みの型 {#registered-types-titan-ships}

登録済みの（「拡張」）型は、1 バイトのコードと `encode`/`decode` コールバックのペアです。コードは 1 バイト（`0..127`）であり、登録マップ（`packages/msgpack/src/index.ts` の `registerCommonTypesFor`）はこの範囲を次のように分割しています：

- **`119..126`** — 標準ライブラリ / ランタイム型（共通型の登録）。
- **`110..118`** — 予約済み（`TitanError` は Titan のワイヤレイヤーによって `110` に登録されます）。
- **`100..109`** — Netron 独自のプロキシ / ストリーム配線用。
- **`1..99`** — 独自のカスタム型用に解放されています。

`registerCommonTypesFor`（`packages/msgpack/src/index.ts`）によって登録される共通型：

| 型       | コード | ワイヤ形式                                                              |
| -------- | ------ | ----------------------------------------------------------------------- |
| `Long`   | `119`  | 符号なしフラグ + 64 ビット整数（`long` パッケージ）                     |
| `BigInt` | `120`  | 10 進数文字列としてエンコード                                           |
| `RegExp` | `121`  | `source` + `flags`                                                      |
| `Set`    | `123`  | サイズプレフィックス + 各値                                             |
| `Map`    | `124`  | サイズプレフィックス + 各 `key`、`value`                                |
| `Date`   | `125`  | `UInt64` としてのエポックミリ秒（ISO 形式ではありません）               |
| `Error`  | `126`  | 標準エラー ID + `name` / `stack` / `message` + 独自のカスタムフィールド |

（`122` は予約済みで未使用です。）

Titan のワイヤレイヤー（`packages/titan/src/netron/packet/serializer.ts`）は残りを登録します：

| 型                | コード | 備考                                                                |
| ----------------- | ------ | ------------------------------------------------------------------- |
| `TitanError`      | `110`  | クラスとコードを保持する完全な構造化エラー                          |
| `Definition`      | `109`  | サービス定義メタデータ（内部用）                                    |
| `Reference`       | `108`  | サービス参照（内部プロキシ配線用）                                  |
| `StreamReference` | `107`  | ストリームハンドル（内部用。[ストリーミング](./streaming.md)を参照） |

`TitanError`（コード `110`）は、型付きエラーをそのままワイヤ越しに伝送するための仕組みです。これは共通型よりも**前**に登録されており（`packages/titan/src/netron/packet/serializer.ts`）、汎用的な `Error` ハンドラー（`126`）より先にそのハンドラーがチェックされるようになっています。`TitanError` は `Error` を継承しているため、より具体的なコーデックが優先される必要があるためです。デコード時には、`code`、`message`、トレーシングフィールド、`cause` チェーン、およびサブクラス固有のフィールド（`serviceId`、`requiredPermission`、`retryAfter` など）を備えた一致するエラーを再構築します。スタックトレースは、サーバー内部のパスの漏洩を防ぐため、**デフォルトではワイヤ上で省略されます**（`packages/titan/src/netron/packet/serializer.ts` の `includeStackTraces`、セキュリティポリシー T#38）。開発ツールからは `setSerializerErrorOptions({ includeStackTraces: true })` を使用して有効にできます。

## カスタム型 {#custom-types}

受信側でクラスの一貫性を保ったまま型そのものとして送信したいドメイン型については、共有の `serializer` に型を登録します。シグネチャは**位置引数**です：

```
serializer.register(typeCode, constructor, encode, decode)
```

（`Serializer.register`、`packages/msgpack/src/serializer.ts`）。`typeCode` は `0..127` の範囲でなければならず、範囲外の場合は `register` が `RangeError` をスローします。`100..126` は予約されているため（上記の表を参照）、**`1..99`** のユーザー領域から選択してください。`encode` コールバックは `(value, buf) => void` であり、`decode` コールバックは再構築された値を返します。`buf` は `SmartBuffer` です。`serializer.encode(field, buf)` でフィールドを書き込み、**同じ順序**で `serializer.decode(buf)` を使って読み戻します（または、組み込みの `Date` コーデックが `writeUInt64BE`/`readUInt64BE` で行っているように、バッファーの型付きプリミティブを直接使用します）。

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

双方のピアは、拡張コードおよびそのフィールドの順序とエンコード方式に合意している必要があります。各ピアは、そのコードを自身のコンストラクターにバインドできます。片側しか登録していない場合やコードが異なる場合、受信側は値を再構築できません。

## カスタムコーデックを使用すべきでない場合 {#when-not-to-use-a-custom-codec}

- **JSON 形式のデータの場合。** プレーンオブジェクトや配列はネイティブにシリアライズされます。`User` や `Order` に対してカスタムコーデックを作成しても、セマンティクスは変わらずオーバーヘッドが増えるだけです。
- **一度しか使わない型の場合。** カスタムコーデックはインフラストラクチャです。その型を 1 つのメソッドでしか使用しない場合は、プレーンオブジェクトを送信して反対側で再構築してください。
- **ピアが独立して更新される場合。** 受信側は未知の拡張コードを受け取ると例外をスローします。新しい拡張を送信する前に、まず読み取り側を導入してください。

## ペイロード制限 {#payload-limits}

デフォルトのパケット上限は **16 MiB**（`netron/packet/index.ts` の `DEFAULT_MAX_PACKET_SIZE`）であり、トランスポートごとに `maxPacketSize` オプション（`netron/transport/types.ts` の `maxPacketSize`）で上書きできます。これは msgpack デコーダーが実行される**前**に `decodePacket` 内でチェックされるため（同ファイルの `decodePacket`）、過大なフレームによって同サイズの一時領域が確保されホストが OOM になることはありません。上限を超えると、デコード時にコード `PAYLOAD_TOO_LARGE`（HTTP 413）の `TitanError` がスローされます。さらに TCP では、ボディを読み取る前に*宣言された*長さに基づいて拒否します（`TcpTransport`）。

各トランスポートには、その上に独自のボディ / フレーム上限も重ねられています。HTTP トランスポートはリクエストボディの上限を設定しており（デフォルト **10 MB**。パブリックオプションは `'10mb'` のような人間が読める文字列としての `maxRequestSize` — `transport/types.ts`）、WebSocket には数値の `maxPayload`（`websocket/types.ts`）があります。`maxPayloadBytes` というオプションはありません。

より大きな転送（ファイルアップロード、バルクデータ）には、以下を使用してください：

- **ストリーミングメソッド** — 1 つの大きな配列ではなくチャンクを yield します。
- **アウトオブバンド転送** — Netron 越しに URL またはストレージキーを渡し、別の HTTP パス経由でバイト列を取得 / アップロードします。

## ラウンドトリップにおける型の忠実性 {#round-trip-type-fidelity}

共通コーデックは、`Date` をエポックミリ秒として、`BigInt` を 10 進数の数字列として、`Map` をペア数に続いてエンコードされたキーと値としてエンコードします。`undefined` には独自の拡張が割り当てられています。`undefined` が設定されたフィールドはデコード後も存在したままになり、欠落したフィールドや `null` と区別できます。

アプリケーションデータにはプレーンなレコードを使用してください。カスタムクラスでインスタンスを再生成するには登録済みのコーデックが必要です。関数値や循環参照グラフは、通常のレコードとして転送することはできません。

## パフォーマンス {#performance}

代表的なリクエストおよびレスポンスで、エンコードとデコードのコストを測定してください。レスポンスに未使用のフィールドが含まれている場合は、エンコード前に結果を射影してください。トランスポートのパケット制限を超えるコレクションについては、ストリームを返してください。
[パッケージベンチマーク](../../utilities/msgpack.md#performance)

## アンチパターン {#anti-patterns}

- **DB の行全体を送信すること。** リポジトリの取得処理はすべての列を含む行を返しますが、クライアントが必要とするのはそのうち 3 つだけです。サーバー側でより小さな形式に射影してください。
- **文字列の ID を `BigInt` として扱うこと。** msgpack の `BigInt` エンコーディングは、エンコード・デコードの両方向で文字列変換を行います。値が `Number`（`Number.isSafeInteger` の範囲内）に収まる場合は `number` を使用し、64 ビットの DB ID の場合は `string` を使用してください。
- **エラーをプレーンオブジェクトとしてエンコードすること。** クラスの識別情報が失われます。`TitanError` のサブクラスを使用してください。フレームワークのコーデックがそれらを保持します。
