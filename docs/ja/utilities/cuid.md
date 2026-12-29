---
sidebar_position: 3
id: "ja/utilities/cuid"
slug: "/ja/docs/utilities/cuid"
title: "cuid ユーティリティ"
description: "分散システム向けの、衝突耐性があり URL セーフなユニーク ID を生成するユーティリティです。"
locale: "ja"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

高速で衝突耐性のある一意の識別子（ユニーク ID）ジェネレーターです。URL セーフで不透明（opaque）かつ非ソート順であり、コーディネーション不要な ID 生成が求められる分散システムに適しています。

`packages/cuid/src/` を基準に検証済みです。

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
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — カスタムの長さとフィンガープリント、カウンターシードで ID を生成するクロージャーを返します。生成した ID を `isCuid()` で検証する場合は、`length` を `2..32` の範囲内に保ってください（`32` を超える値は `isCuid()` の最大長を超過します）。

## 特性 {#properties}

| 項目 | 値 |
| -------- | ----- |
| 長さ | 16 文字（デフォルト。`createOptimizedCuid` で設定可能） |
| アルファベット | `[a-z0-9]`（URL セーフ、大文字小文字を区別しない） |
| 時刻シード | はい — `Date.now()` とプロセスごとのカウンターがハッシュに入力されますが、出力は SHA3-512 ダイジェストであり、文字通りの時刻プレフィックスでは**ありません** |
| 衝突耐性 | 時刻 + 呼び出しごとのソルト + 単調増加カウンター + プロセスごとのフィンガープリントのハッシュ |
| 予測可能性 | いいえ — ソルト付きハッシュ出力 |
| 速度 | 最新の CPU で約 3M ID/秒 |

## フォーマット {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

先頭の文字はランダムな `a–z` の英字です。残りの部分は、タイムスタンプ、呼び出しごとのソルト、単調増加カウンター、およびプロセスごとのフィンガープリントを結合した SHA3-512 ダイジェストの 36 進数（base36）表現です。後から解析して取り出せるような文字通りの時刻やカウンターの部分文字列は**存在せず**、ID は完全に非ソート順になります。

## cuid を使用すべき場面 {#when-to-use-cuid}

- **分散主キー** — クライアント側で生成してサーバーへ送信でき、コーディネーションのためのラウンドトリップが不要です。
- **公開向け ID** — URL に収まる十分な短さがあり、順序や規模の情報を漏洩しない十分な不透明性を備えています。
- **不透明でコーディネーション不要な識別子** — 中央のアロケーターを使わずにどこでも生成でき、行数や挿入順序を外部に漏らしません。

## cuid を使用すべきでない場面 {#when-not-to-use-cuid}

- **暗号学的な乱数性** — cuid は衝突耐性を備えていますが、暗号学的に安全な乱数ではありません。セッショントークンや API キーには `crypto.randomBytes` を使用してください。
- **辞書順で時刻ソート可能なキー** — 出力はソルト付きハッシュであり、ソート可能な時刻プレフィックスではありません。cuid でソートしても時系列順には**なりません**。時系列ソートが必要な場合は、Snowflake や ULID 方式を使用してください。
- **数値 ID** — cuid は文字列です。整数の主キーが必要な場合は、Snowflake スタイルの方式を使用してください。

## 使用例 {#examples}

### エンティティ用の ID 生成 {#generate-ids-for-entities}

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

### べき等性キー（Idempotency key） {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

クライアントがキーを生成し、ネットワークエラー時には同じキーを使用してリトライすることで、サーバー側で重複排除を行います。

### データベースのデフォルト値 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

ほとんどのリポジトリでは ID カラムのデフォルト値として cuid が設定されているため、挿入時に手動で生成する必要はほとんどありません。

## パフォーマンス {#performance}

| シナリオ | スループット |
| -------- | ---------- |
| シングルスレッド（最新 CPU） | 約 3M ID/秒 |
| ホットループ内（I/O なし） | 約 5M+ ID/秒 |
| クロスプロセス（プロセスごとのカウンターリセット） | 線形スケール、競合なし |

ジェネレーターは呼び出し側から見てステートレスであり、呼び出し間でロック競合は発生しません。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

- **`titan-database`** — リポジトリの主キーのデフォルトとして使用されています。
- **Omnitron** — 内部のリクエスト ID、プロセス ID、実行 ID として使用されています。
- **`titan-pm`** — ワーカープール ID として使用されています。
- **`titan-events`** — メッセージ ID として使用されています。

## 関連項目 {#see-also}

- [common](./common.md) — 姉妹ユーティリティ（述語、Promise など）
- [titan-database](../titan/modules/database.mdx) — cuid の主なユースケース
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 衝突耐性だけでは不十分な場合の暗号学的な代替手段
