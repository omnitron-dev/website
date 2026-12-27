---
sidebar_position: 1
id: "ja/testing/index"
slug: "/ja/docs/testing"
title: "概要"
description: "このスタック上に構築されたアプリケーションのテスト方法 — ユニット、結合、クロスランタイム、E2E テスト。"
locale: "ja"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# テスト {#testing}

このスタックにおけるテストの実践的なガイドです。単一クラスのユニットテストから、実際の Netron クライアントを通じて実際の React アプリケーションを操作する E2E テストまで、4 つのレベルを網羅しています。

## テストピラミッド {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| レベル | 対象 | ツール | 速度 | 用途 |
| ----- | ---- | ---- | ----- | ---- |
| **ユニット（Unit）** | 単一のクラス / 関数 | Vitest | μs–ms | 純粋なロジック |
| **モジュール（Module）** | DI グラフ + モック | Vitest + `Application.create({ overrides })` | ms | サービス間の連携 |
| **結合（Integration）** | 実際のアプリ、インメモリインフラ | Vitest + Titan テストユーティリティ | 数十 ms | モジュールをまたぐフロー |
| **E2E** | 実際のデーモン、実際のクライアント | Vitest / Playwright | 数秒 | システム全体 |

## ツール {#tooling}

| パッケージ | 役割 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | テストランナー。ネイティブ ESM、TypeScript 対応、高速です。 |
| [`@omnitron-dev/testing`](./testing-package.md) | クロスランタイムヘルパー + 非同期プリミティブ + Titan 固有のテスト連携機能 |
| [`@playwright/test`](https://playwright.dev/) | E2E ブラウザ自動化。Web アプリで使用します。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron を呼び出す React コンポーネント向けの `TestNetronProvider` |
| テストフィクスチャ用データベース | 実際のアプリケーションマイグレーションを適用した専用の PostgreSQL データベース（稼働中のデーモン用データベースは決して使用しません） |

Omnitron の SQL 結合テストスイートは、テスト用 PostgreSQL サーバー上にスイートごとのデータベースを作成し、完了後に削除します。ワークスペース全体の実行におけるテストサービスは `pnpm test:ci` が管理します。テストサーバーが存在しない場合は理由付きでスキップとして報告され、SQL の動作が成功した証拠とはみなされません。

## ファイルの配置場所 {#what-lives-where}

- **ユニットテスト + モジュールテスト**はコードの近くに配置します：`src/foo.ts` + `src/__tests__/foo.test.ts`。
- **結合テスト**は `<package>/test/` または `<app>/test/` に配置します。
- **E2E テスト**は `<app>/e2e/` に配置します（慣例として Playwright を使用します）。
- **パフォーマンス + 負荷テスト**は `<package>/benchmark/` に配置します。

## 4 つのガイドページ {#the-four-pages}

| ページ | 内容 |
| ---- | -------------- |
| [テストパッケージリファレンス](./testing-package.md) | `@omnitron-dev/testing` API — 非同期ヘルパー、ランタイムアダプター、モックプリミティブ |
| [結合テストパターン](./integration.md) | `Application.create({ overrides })`、インメモリ DB、フェイククロック、トランザクションロールバック |
| [クロスランタイムテスト](./cross-runtime.md) | 同じテストソースを Node + Bun + Deno 上で実行する方法 |
| [React コンポーネントテスト](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、エラーバウンダリ |

さらに、モジュールごとのテストリファレンスとして [Titan / テスト / モジュール](../titan/testing/modules.md) があり、各モジュールのモックレシピを掲載しています。

## クイックリファレンス — レベルごとのテスト例 {#quick-reference--one-test-per-level}

### ユニット {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

DI も非同期処理もモックも使わず、純粋な関数とその期待値だけを記述します。

### モジュール {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container, Scope } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

DI コンテナは実際のものを使用し、依存関係はオーバーライド機構を通じてモック化します。

### 結合 {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:   [AppModule],
      overrides: [{ provide: MAILER_TOKEN, useClass: FakeMailer }],
      disableGracefulShutdown: true,
    });
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

実際の `Application`、実際の DI、実際のモジュール横断フローを使用し、最も外側の外部連携（メーラー）だけをフェイクに置き換えます。

### E2E {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

実際のデーモン、実際の React アプリケーション、実際のブラウザを使用します。最も低速なレイヤーであるため、実行は最小限に抑えます。

## モジュールごとのモック作成 {#per-module-mocking}

14 個の Titan モジュールそれぞれについて、最も手軽にモックを作成する方法は [Titan / テスト / モジュール](../titan/testing/modules.md) にまとめられています。主な例は以下のとおりです：

| モジュール | パターン |
| ------ | ------- |
| `ConfigModule` | `get: () => ...` を持つ `useValue` ConfigService |
| `LoggerModule` | `@omnitron-dev/titan/module/logger` の `createNullLogger()` |
| `TitanDatabaseModule` | インメモリ SQLite またはトランザクションロールバック付き Postgres |
| `TitanCacheModule` | インメモリ L1 のみ |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 固定クレームを返す `useValue` JWT サービス |
| `TitanMetricsModule` | `'memory'` ストレージ（`recordTyped` スパイでアサート） |
| `TitanHealthModule` | `'healthy'` を返す単一のインジケーター |

各モジュールのページには「最小限のモック」スニペットが用意されています。

## ベストプラクティス {#best-practices}

- **振る舞いを証明できる最も低いレベルでテストする。** 同じアサーションであれば、結合テストよりモジュールテスト、モジュールテストよりユニットテストのほうが優れており、1000 倍高速に実行できます。
- **1 つのテストにつき 1 つの振る舞いの意図を検証する。** 複数の `expect` を書くこと自体は問題ありませんが、1 つのテストに複数の意図を混ぜると失敗時の原因が読み取りにくくなります。
- **モジュールテストでは実際の DI を使用する。** コンテナをモック化すると、本番環境で発生するワイヤリングのバグを見逃してしまいます。
- **結合テストでは実際の Application を使用する。** ライフサイクルをモック化すると、実行順序に関するバグを見逃してしまいます。
- **DB テストにはトランザクションロールバックを使用する。** 高速かつ分離されており、クリーンアップの定型処理も不要になります。
- テスト用の `Application.create` には **`disableGracefulShutdown: true`** を指定し、シグナルハンドラーの登録をスキップします。
- **テストを並列実行する。** Vitest はデフォルトで並列実行を行うため、テスト同士を独立に保ってください（モジュール状態の共有や DB 行の共有を避けます）。

## アンチパターン {#anti-patterns}

- **フレームワークをモック化すること。** `Application` や `Container` をモック化すると、自分のコードではなくモック自体をテストしていることになります。
- **非同期処理の待機にスリープを使うこと。** Vitest のフェイクタイマーまたは `await someEvent` を使用してください。`await delay(100)` は不安定なテスト（フレーキーテスト）の温床になります。
- **E2E テストのみに頼ること。** E2E は統合バグを検出できますが、開発ループを遅くします。アサーションはテストピラミッドの下位層へ押し下げてください。
- **`dist/` 内にテストファイルを配置すること。** テストはソースから実行すべきであり、コンパイル済みテストはソースとの乖離を招きます。

## 関連項目 {#see-also}

- [テストパッケージリファレンス](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / テスト](../titan/testing/overview.md) — フレームワークレベルのガイド
- [Titan / テスト / モジュール](../titan/testing/modules.md) — モジュールごとのモックレシピ
- [Netron React テスト](../frontend/netron/testing.md) — `TestNetronProvider`
