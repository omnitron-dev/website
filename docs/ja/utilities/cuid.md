---
sidebar_position: 3
id: "ja/utilities/cuid"
slug: "/ja/docs/utilities/cuid"
title: "cuid ユーティリティ"
description: "分散システム向けの衝突耐性と URL セーフ性を備えた一意の ID を生成します。"
locale: "ja"
canonicalId: "utilities/cuid"
canonicalSha256: "7a3d8289f3574e9e"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

高速で衝突耐性のある一意の識別子ジェネレーターです。URL セーフで不透明（opaque）、かつソート順を持たないため、調整（coordination）不要な ID 生成が求められる分散システムに適しています。

`packages/cuid/src/` に基づいて検証済みです。

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — ID を生成します（デフォルトは 16 文字）。
- `isCuid(id)` — 軽量な妥当性チェックを行います（先頭文字が `a-z`、残りが `[a-z0-9]`、長さ 2〜32 文字）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — カスタムの長さ・フィンガープリント・カウンターシードで ID を生成するクロージャーを返します。生成した ID を `isCuid()` で検証する場合は、`length` を `2..32` の範囲内に収めてください（`32` を超える値は `isCuid()` の最大長を超過します）。

## プロパティ {#properties}

| プロパティ | 値 |
| -------- | ----- |
| 長さ | 16 文字（デフォルト。`createOptimizedCuid` で設定可能） |
| アルファベット | `[a-z0-9]`（URL セーフ、大文字・小文字を区別しない） |
| 時刻シード | あり — `Date.now()` とプロセス単位のカウンターがハッシュに入力されますが、出力は SHA3-512 ダイジェストであり、文字通りのタイムスタンプ接頭辞では**ありません** |
| 衝突耐性 | 時刻 + 呼び出しごとのソルト + 単調増加カウンター + プロセス単位のフィンガープリントのハッシュ |
| 予測可能性 | なし — ソルト付きハッシュ出力 |
| 速度 | 最新の CPU で約 300 万 ID/秒 |

## フォーマット {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

先頭 1 文字はランダムな `a–z` の英小文字で、残りはタイムスタンプ、呼び出しごとのソルト、単調増加カウンター、およびプロセス単位のフィンガープリントを入力とした base36 形式の SHA3-512 ダイジェストです。後から解析して取り出せるような文字通りの時刻やカウンターの部分文字列は**存在せず**、ID には一切の順序性がありません。

## cuid を使用する場面 {#when-to-use-cuid}

- **分散主キー** — クライアント側で生成してサーバーへ送信でき、調整のためのラウンドトリップが不要です。
- **公開向け ID** — URL に含めるのに十分な短さでありながら、生成順序や規模に関する情報が漏れない程度に不透明です。
- **調整不要で不透明な識別子** — 中央のアロケーターなしでどこでも生成でき、行数や挿入順序が外部に漏れることもありません。

## cuid を使用しないほうがよい場面 {#when-not-to-use-cuid}

- **暗号学的な乱数性が必要な場合** — cuid には衝突耐性がありますが、暗号学的に安全な乱数ではありません。セッショントークンや API キーには `crypto.randomBytes` を使用してください。
- **辞書順で時刻ソート可能なキーが必要な場合** — 出力はソルト付きハッシュであり、ソート可能な時刻接頭辞ではありません。cuid でソートしても時系列順には**なりません**。そのような用途には Snowflake や ULID 方式を使用してください。
- **数値 ID が必要な場合** — cuid は文字列です。整数型の主キーが必要な場合は、Snowflake 形式のスキームを使用してください。

## 使用例 {#examples}

### エンティティの ID を生成する {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### リクエスト ID {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### べき等キー {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

クライアントがキーを生成し、ネットワークエラー時に同じキーを使ってリトライすることで、サーバー側で重複排除を行えます。

### データベースのデフォルト値 {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` は `@omnitron-dev/cuid` に依存していません。組み込みのデータベース ID ヘルパーは PostgreSQL の `UUID_V7_DEFAULT`（`uuid_v7()`）であり、`@omnitron-dev/titan/utils` の `generateUuidV7()` と組み合わせて使用します。短く URL セーフな文字列識別子が必要な場合は、アプリケーションコード内で明示的に `cuid()` の値を生成してください。

## パフォーマンス {#performance}

| シナリオ | スループット |
| -------- | ---------- |
| シングルスレッド（最新 CPU） | 約 300 万 ID/秒 |
| ホットループ内（I/O なし） | 約 500 万以上 ID/秒 |
| クロスプロセス（プロセス単位のカウンターリセットあり） | 線形スケール、競合なし |

呼び出し側から見てジェネレーターはステートレスであり、呼び出し間でロック競合は発生しません。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — クライアント側の相関 ID およびリクエスト識別子（`v0.4.51` 時点でのこのパッケージの内部コンシューマー）。
- **アプリケーションコード** — URL セーフで人が共有しやすい ID（36 文字の UUID より短い形式）として利用されます。サーバー側の Titan / Omnitron パッケージでは、保存される行や内部 ID に対して `@omnitron-dev/cuid` に依存するのではなく、`@omnitron-dev/titan/utils` の `generateUuidV7()` または `node:crypto` の UUID を使用しています。

## 関連項目 {#see-also}

- [common](./common.md) — 兄弟ユーティリティ（述語、Promise など）
- [titan-database](../titan/modules/database.mdx) — データベース主キー（`UUID_V7_DEFAULT` / `generateUuidV7()` を使用）
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 衝突耐性だけでは不十分な場合の暗号学的代替手段
