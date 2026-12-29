---
sidebar_position: 1
id: "ja/testing/index"
slug: "/ja/docs/testing"
title: "概要"
description: "このスタック上に構築されたアプリのテスト方法 — ユニット、インテグレーション、クロスランタイム、E2E。"
locale: "ja"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# テスト {#testing}

このスタックにおけるテストの実践的なガイドです。単一クラスのユニットテストから、実際の Netron クライアントを介して実際の React アプリを操作する E2E テストまで、4 つのレベルをカバーしています。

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
| ------ | ---- | ------ | ---- | ---- |
| **ユニット** | 単一のクラス / 関数 | Vitest | μs–ms | 純粋なロジック |
| **モジュール** | DI グラフ + モック | Vitest + `Container` / `createTestModule` | ms | サービス間の連携 |
| **インテグレーション** | 実際のアプリ、インメモリインフラ | Vitest + Titan テストユーティリティ | 数十 ms | モジュール横断のフロー |
| **E2E** | 実際のデーモン、実際のクライアント | Vitest / Playwright | 数秒 | システム全体 |

## ツール {#tooling}

| パッケージ | 役割 |
| ---------- | ---- |
| [`vitest`](https://vitest.dev/) | テストランナーです。ネイティブ ESM、TypeScript に対応し、高速です。 |
| [`@omnitron-dev/testing`](./testing-package.md) | クロスランタイムヘルパー + 非同期プリミティブ + Titan 固有のテストグルー |
| [`@playwright/test`](https://playwright.dev/) | E2E ブラウザ自動化ツールです。Web アプリで使用します。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron を呼び出す React コンポーネント向けの `TestNetronProvider` |
| テストフィクスチャ用データベース | 実際のアプリケーションマイグレーションを適用した専用の PostgreSQL データベースです。実行中のデーモンのデータベースは決して使用しません |

Omnitron の SQL インテグレーションスイートは、テスト用 PostgreSQL サーバー上にスイートごとにデータベースを作成し、完了後に削除します。ワークスペース全体の実行におけるテストサービスは `pnpm test:ci` が管理します。テストサーバーが存在しない場合は理由付きでスキップとして報告されますが、これは SQL の動作がパスしたことを示す証拠にはなりません。

## ファイルの配置 {#what-lives-where}

- **ユニット + モジュールテスト**はコードの隣に配置します: `src/foo.ts` +
  `src/__tests__/foo.test.ts`。
- **インテグレーションテスト**は `<package>/test/` または `<app>/test/` に配置します。
- **E2E テスト**は `<app>/e2e/` に配置します（慣例により Playwright を使用）。
- **パフォーマンス + 負荷テスト**は `<package>/benchmark/` に配置します。

## 4 つのガイドページ {#the-four-pages}

| ページ | 内容 |
| ------ | ---- |
| [Testing パッケージリファレンス](./testing-package.md) | `@omnitron-dev/testing` API — 非同期ヘルパー、ランタイムアダプター、モックプリミティブ |
| [インテグレーションパターン](./integration.md) | `createTestModule`、`Application.create()`、インメモリ DB、フェイククロック、データベースのクリーンアップ |
| [クロスランタイムテスト](./cross-runtime.md) | 同じテストソースを Node + Bun + Deno で実行する方法 |
| [React コンポーネントテスト](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、エラーバウンダリ |

さらに、モジュールごとのテストリファレンスとして
[Titan / テスト / モジュール](../titan/testing/modules.md) があります。
このページでは各モジュールのモックレシピを紹介しています。

## クイックリファレンス — 各レベルのテスト例 {#quick-reference--one-test-per-level}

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

DI も非同期処理もモックも使用せず、関数と期待される結果だけを検証します。

### モジュール {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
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

DI コンテナは本物を使用し、依存関係はオーバーライド機構によってモックに差し替えます。

### インテグレーション {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:                 [AppModule],
      providers:               [[MAILER_TOKEN, { useClass: FakeMailer }]],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    try {
      const users  = app.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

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

実際の `Application`、実際の DI、実際のモジュール横断フローを使用し、最外部の連携（メーラー）のみをフェイクにします。（`app.resolve()` は同期処理です。非同期ファクトリプロバイダーには `await app.resolveAsync()` を使用してください。）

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

実際のデーモン、実際の React アプリ、実際のブラウザを使用します。最も低速なレイヤーであるため、実行は必要最小限にとどめてください。

## モジュールごとのモック {#per-module-mocking}

17 個のスタンドアロン Titan モジュールそれぞれについて、モックを作成するための最短手順は [Titan / テスト / モジュール](../titan/testing/modules.md) に記載されています。主なクイックリンクは以下のとおりです:

| モジュール | パターン |
| ---------- | -------- |
| `ConfigModule` | `get: () => ...` を持つ ConfigService を `useValue` で指定 |
| `LoggerModule` | `@omnitron-dev/titan/module/logger` の `createNullLogger()` を使用 |
| `TitanDatabaseModule` | インメモリ SQLite またはトランザクションロールバック付きの Postgres |
| `TitanCacheModule` | インメモリ L1 のみ |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 固定のクレームを返す JWT サービスを `useValue` で指定 |
| `TitanMetricsModule` | `'memory'` ストレージを使用し、`recordTyped` スパイでアサート |
| `TitanHealthModule` | `'healthy'` を返す 1 つのインジケーターを指定 |

各モジュールのページには「最小モック（Smallest mock）」スニペットが用意されています。

## ベストプラクティス {#best-practices}

- **動作を証明できる最も低いレベルでテストする。** 同じアサーションであれば、ユニットテストはモジュールテストより、モジュールテストはインテグレーションテストより優れています（速度は 1000 倍になります）。
- **1 つのテストにつき 1 つの振る舞いの意図を検証する。** 複数の `expect` を書くこと自体は問題ありませんが、1 つのテストに複数の意図を混在させると、失敗時に原因が読み取りにくくなります。
- **モジュールテストでは実際の DI を使用する。** コンテナをモックすると、本番環境で発生するワイヤリングのバグを見逃してしまいます。
- **インテグレーションテストでは実際の Application を使用する。** ライフサイクルをモックすると、実行順序に関するバグを見逃してしまいます。
- **DB テストにはトランザクションロールバックを使用する。** 高速かつ分離されており、クリーンアップ用のボイラープレートが不要になります。
- **テスト時の `Application.create` には `processHandlers: false` を設定する**（必要に応じて `disableGracefulShutdown: true` も併用）。これにより `SIGINT`/`SIGTERM` シグナルハンドラーの登録をスキップできます。
- **テストを並列実行する。** Vitest はデフォルトで並列実行を行います。モジュール状態の共有や DB 行の共有を避け、テストの独立性を保ってください。

## アンチパターン {#anti-patterns}

- **フレームワークをモックする。** `Application` や `Container` をモックすると、自分たちのコードではなくモックをテストすることになってしまいます。
- **非同期処理の待機に sleep を使う。** Vitest のフェイクタイマーや `await someEvent` を使用してください。`await delay(100)` はフレーキーテストの温床になります。
- **E2E のみに頼る。** E2E は統合バグを検出できますが、開発ループを遅くします。アサーションはピラミッドの下層へ押し下げてください。
- **`dist/` の隣にテストファイルを配置する。** テストはソースから直接実行してください。コンパイル済みテストはソースと乖離しやすくなります。

## 関連項目 {#see-also}

- [Testing パッケージリファレンス](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / テスト](../titan/testing/overview.md) — フレームワークレベルのガイド
- [Titan / テスト / モジュール](../titan/testing/modules.md) — モジュールごとのモックレシピ
- [Netron React テスト](../frontend/netron/testing.md) — `TestNetronProvider`
