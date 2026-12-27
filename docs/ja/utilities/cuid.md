---
sidebar_position: 3
id: "ja/utilities/cuid"
slug: "/ja/docs/utilities/cuid"
title: "cuid ユーティリティ"
description: "分散システム向けの衝突耐性・URL セーフな一意 ID を生成します。"
locale: "ja"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

高速で衝突耐性を備えた一意 ID（ユニーク識別子）ジェネレーターです。URL セーフかつ単調ソート可能であり、調整不要（coordination-free）な ID 生成が求められる分散システムに適しています。

`packages/cuid/src/` に基づき検証済みです。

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
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — カスタムの長さ、フィンガープリント、およびカウンターシードで ID を生成するクロージャーを返します。

## 特性 {#properties}

| 項目 | 値 |
| ---- | -- |
| 長さ | 16 文字（デフォルト。`createOptimizedCuid` で設定可能） |
| 文字セット | `[a-z0-9]`（URL セーフ、大文字・小文字を区別しない） |
| 時刻シード | あり — `Date.now()` とプロセスごとのカウンターがハッシュの入力に使われますが、出力は SHA3-512 ダイジェストであり、時刻プレフィックスそのものでは**ありません** |
| 衝突耐性 | 時刻 + 呼び出しごとのソルト + 単調カウンター + プロセスごとのフィンガープリントのハッシュ |
| 予測可能性 | なし — ソルト付きハッシュ出力 |
| 生成速度 | 最新の CPU で毎秒約 300 万 ID |

## フォーマット {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

先頭の 1 文字はランダムな `a–z` の英字であり、残りはタイムスタンプ、呼び出しごとのソルト、単調カウンター、およびプロセスごとのフィンガープリントから生成された SHA3-512 ダイジェストの base36 表現です。後からパースして取り出せるような時刻やカウンターの部分文字列は**含まれておらず**、ソート可能性は辞書順ではなく概算的なものです。

## cuid を使用すべき場面 {#when-to-use-cuid}

- **分散プライマリーキー** — クライアント側で生成してサーバーへ送信でき、調整のための往復通信が不要です。
- **公開用 ID** — URL に適した短さでありながら、生成順序やシステム規模の情報が漏洩しない十分な不透明性を備えています。
- **調整不要で不透明な識別子** — 中央のアロケーターなしでどこからでも生成でき、行数や挿入順序を外部に推測されません。

## cuid を使用すべきでない場面 {#when-not-to-use-cuid}

- **暗号論的ランダム性が必要な場合** — cuid は衝突耐性を備えていますが、暗号論的に安全（予測不能）な乱数ではありません。セッショントークンや API キーには `crypto.randomBytes` を使用してください。
- **辞書順での時系列ソートが必要なキー** — 出力はソルト付きハッシュであり、ソート可能な時刻プレフィックスではありません。cuid でソートしても時系列順には**なりません**。時系列ソートが必要な場合は snowflake や ULID 方式を使用してください。
- **数値 ID** — cuid は文字列です。整数型のプライマリーキーが必要な場合は、snowflake 形式の方式を使用してください。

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

### べき等性キー {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

クライアントがキーを生成し、ネットワークエラー時には同じキーを使ってリトライすることで、サーバー側で重複を排除します。

### データベースのデフォルト値 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

ほとんどのリポジトリでは ID カラムのデフォルト値として cuid が設定されているため、レコード挿入時に手動で生成する必要はほとんどありません。

## パフォーマンス {#performance}

| シナリオ | スループット |
| -------- | ------------ |
| 最新の CPU（シングルスレッド） | 毎秒約 300 万 ID |
| ホットループ内（I/O なし） | 毎秒約 500 万 ID 以上 |
| クロスプロセス（プロセスごとにカウンターをリセット） | リニアにスケール（競合なし） |

ジェネレーターは呼び出し側から見てステートレスであり、呼び出し間でロック競合が発生しません。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

- **`titan-database`** — リポジトリのプライマリーキーのデフォルト値。
- **Omnitron** — 内部リクエスト ID、プロセス ID、実行（run）ID。
- **`titan-pm`** — ワーカープール ID。
- **`titan-events`** — メッセージ ID。

## 関連項目 {#see-also}

- [common](./common.md) — 関連ユーティリティ（述語関数、Promise など）
- [titan-database](../titan/modules/database.mdx) — cuid の主なユースケース
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 衝突耐性だけでは不十分な場合の暗号論的な代替手段
