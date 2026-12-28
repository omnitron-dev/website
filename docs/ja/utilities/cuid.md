---
sidebar_position: 3
id: "ja/utilities/cuid"
slug: "/ja/docs/utilities/cuid"
title: "cuid ユーティリティ"
description: "分散システム向けの衝突耐性を備えたURLセーフな一意IDを生成します。"
locale: "ja"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

高速で衝突耐性のある一意な識別子ジェネレーターです。URLセーフで不透明（opaque）かつ非ソート順のIDを生成し、調整不要（coordination-free）なID生成が求められる分散システムに適しています。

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

- `cuid()` — IDを生成します（デフォルトは16文字）。
- `isCuid(id)` — 軽量な妥当性チェックを行います（先頭文字が `a-z`、残りが `[a-z0-9]`、長さ 2〜32 文字）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — カスタムの長さ、フィンガープリント、およびカウンターシードでIDを生成するクロージャを返します。

## プロパティ {#properties}

| プロパティ | 値 |
| -------- | ----- |
| 長さ | 16文字（デフォルト。`createOptimizedCuid` で設定可能） |
| アルファベット | `[a-z0-9]`（URLセーフ、大文字・小文字を区別しない） |
| 時刻シード | あり — `Date.now()` とプロセス単位のカウンターがハッシュ入力に使われますが、出力は SHA3-512 ダイジェストであり、リテラルな時刻プレフィックスでは**ありません** |
| 衝突耐性 | 時刻 + 呼び出しごとのソルト + 単調増加カウンター + プロセスごとのフィンガープリントのハッシュ |
| 予測可能性 | なし — ソルト付きハッシュ出力 |
| 速度 | 最新のCPUで約300万 ID/秒 |

## フォーマット {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

先頭の1文字はランダムな `a–z` の英字です。残りの部分は、タイムスタンプ、呼び出しごとのソルト、単調増加カウンター、およびプロセスごとのフィンガープリントを入力とする SHA3-512 ダイジェストの base36 表現です。元の時刻やカウンターを解析して取り出せるようなリテラルな部分文字列は**含まれません**。生成されるIDは完全に非ソート順です。

## cuid を使用すべき場面 {#when-to-use-cuid}

- **分散システムの主キー** — クライアント側で生成してサーバーへ送信でき、調整のためのラウンドトリップが不要です。
- **外部公開用ID** — URLに含めるのに十分な短さでありながら、生成順や規模の情報が漏洩しない不透明性を備えています。
- **不透明で調整不要な識別子** — 中央アロケーターを使わず、行数や挿入順序を外部に漏らすことなく、どこでもIDを生成できます。

## cuid を使用すべきでない場面 {#when-not-to-use-cuid}

- **暗号論的ランダム性** — cuid は衝突耐性を持ちますが、暗号論的にランダムではありません。セッショントークンやAPIキーには `crypto.randomBytes` を使用してください。
- **辞書順で時刻ソート可能なキー** — 出力はソルト付きハッシュであり、ソート可能な時刻プレフィックスではありません。cuid でソートしても時系列順には**なりません**。時系列ソートが必要な場合は、snowflake や ULID 方式を使用してください。
- **数値ID** — cuid は文字列です。整数型の主キーが必要な場合は、snowflake 型の方式を使用してください。

## 使用例 {#examples}

### エンティティ用IDの生成 {#generate-ids-for-entities}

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

### リクエストID {#request-ids}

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

クライアント側でキーを生成し、ネットワークエラー発生時には同じキーを使ってリトライすることで、サーバー側で重複排除を行えます。

### データベースのデフォルト値 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

ほとんどのリポジトリではIDカラムのデフォルト値として cuid が設定されているため、レコード挿入時に手動で生成する必要はほとんどありません。

## パフォーマンス {#performance}

| シナリオ | スループット |
| -------- | ---------- |
| シングルスレッドの最新CPU | 約300万 ID/秒 |
| ホットループ内（I/Oなし） | 約500万+ ID/秒 |
| クロスプロセス（プロセスごとにカウンターをリセット） | リニアにスケール、競合なし |

呼び出し元の視点ではジェネレーターはステートレスであり、呼び出し間でロック競合は発生しません。

## スタック内での利用箇所 {#where-its-used-in-the-stack}

- **`titan-database`** — リポジトリの主キーのデフォルト。
- **Omnitron** — 内部リクエストID、プロセスID、実行ID。
- **`titan-pm`** — ワーカープールID。
- **`titan-events`** — メッセージID。

## 関連項目 {#see-also}

- [common](./common.md) — 関連ユーティリティ（述語関数、Promise など）
- [titan-database](../titan/modules/database.mdx) — cuid の主なユースケース
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 衝突耐性だけでは不十分な場合の暗号論的な代替手段
