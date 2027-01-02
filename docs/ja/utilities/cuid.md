---
sidebar_position: 3
id: "ja/utilities/cuid"
slug: "/ja/docs/utilities/cuid"
title: "cuid ユーティリティ"
description: "分散システム向けの衝突耐性を備えた URL セーフな一意 ID を生成します。"
locale: "ja"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

高速で衝突耐性のある一意の識別子ジェネレーターです。URL セーフで不透明（opaque）、かつソート順を持たないため、調整（coordination）不要な ID 生成が求められる分散システムに適しています。

`packages/cuid/src/` に対して検証済みです。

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
- `isCuid(id)` — 低コストの妥当性チェックを行います（先頭文字が `a-z`、残りが `[a-z0-9]`、長さ 2〜32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — カスタムの長さ・フィンガープリント・カウンターシードで ID を生成するクロージャーを返します。生成した ID を `isCuid()` で検証する場合は、`length` を `2..32` の範囲内に収めてください（`32` を超える値は `isCuid()` の最大長を超過します）。

## プロパティ {#properties}

| プロパティ | 値 |
| -------- | ----- |
| 長さ | 16 文字（デフォルト。`createOptimizedCuid` で設定可能） |
| 文字セット | `[a-z0-9]`（URL セーフ、大文字・小文字を区別しない） |
| 時刻シード | あり — `Date.now()` とプロセス単位のカウンターをハッシュに入力しますが、出力は SHA3-512 ダイジェストであり、文字通りの時刻プレフィックスでは**ありません** |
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

先頭の文字はランダムな `a–z` の英小文字で、残りはタイムスタンプ、呼び出しごとのソルト、単調増加カウンター、およびプロセス単位のフィンガープリントを SHA3-512 でハッシュ化した base36 ダイジェストです。後からパースして取り出せるような文字通りの時刻やカウンターの部分文字列は**存在せず**、ID は完全に非ソート順となります。

## cuid を使うべき場面 {#when-to-use-cuid}

- **分散プライマリキー** — クライアント側で生成してサーバーへ送信でき、調整のためのラウンドトリップが不要です。
- **公開向け ID** — URL に含められるほど短く、順序や規模の情報を漏洩しない程度に不透明です。
- **不透明で調整不要な識別子** — 中央アロケーターを使わずにどこでも生成でき、行数や挿入順を外部に漏らしません。

## cuid を使うべきではない場面 {#when-not-to-use-cuid}

- **暗号学的な乱数性** — cuid は衝突耐性を備えていますが、暗号学的に安全な乱数ではありません。セッショントークンや API キーには `crypto.randomBytes` を使用してください。
- **辞書順で時刻ソート可能なキー** — 出力はソルト付きハッシュであり、ソート可能な時刻プレフィックスではありません。cuid でソートしても時系列順には**なりません**。その用途には snowflake や ULID 方式を使用してください。
- **数値型 ID** — cuid は文字列です。整数のプライマリキーが必要な場合は、snowflake 形式の方式を使用してください。

## 使用例 {#examples}

### エンティティ用 ID の生成 {#generate-ids-for-entities}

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

クライアントがキーを生成し、ネットワークエラー時に同じキーでリトライすることで、サーバー側で重複を排除します。

### データベースのデフォルト値 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

ほとんどのリポジトリでは ID カラムのデフォルト値に cuid が設定されているため、挿入時に手動で生成することはほぼありません。

## パフォーマンス {#performance}

| シナリオ | スループット |
| -------- | ---------- |
| シングルスレッド（最新 CPU） | 約 300 万 ID/秒 |
| ホットループ内（I/O なし） | 約 500 万 ID/秒以上 |
| プロセス間（プロセス単位のカウンターリセット） | リニア、競合なし |

ジェネレーターは呼び出し元の視点からステートレスであり、呼び出し間でロック競合は発生しません。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — クライアント側の相関 ID およびリクエスト識別子（`v0.4.48` 時点での同パッケージの内部利用箇所）。
- **アプリケーションコード** — URL セーフで人間にも共有しやすい ID（36 文字の UUID より短い）。サーバー側の Titan/Omnitron パッケージでは、保存される行や内部 ID に対して `@omnitron-dev/cuid` に依存する代わりに、`@omnitron-dev/titan/utils` の `generateUuidV7()` または `node:crypto` の UUID を使用します。

## 関連項目 {#see-also}

- [common](./common.md) — 兄弟ユーティリティ（述語、Promise など）
- [titan-database](../titan/modules/database.mdx) — cuid の主なユースケース
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 衝突耐性だけでは不十分な場合の暗号学的な代替手段
