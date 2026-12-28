---
sidebar_position: 1
id: "ja/testing/index"
slug: "/ja/docs/testing"
title: "概要"
description: "このスタック上で構築されたアプリケーションのテスト方法 — ユニット、統合、クロスランタイム、E2Eテスト。"
locale: "ja"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# テスト {#testing}

このスタックにおけるテストの実践的なガイドです。単一クラスのユニットテストから、実際の Netron クライアントを介して実際の React アプリケーションを操作する E2E テストまで、4つのレベルを網羅しています。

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
| **Unit** | 単一のクラス / 関数 | Vitest | μs–ms | 純粋なロジック |
| **Module** | DI グラフ + モック | Vitest + `Container` / `createTestModule` | ms | サービス間の連携 |
| **Integration** | 実際のアプリ、インメモリインフラ | Vitest + Titan テストユーティリティ | 数十 ms | モジュール横断のフロー |
| **E2E** | 実際のデーモン、実際のクライアント | Vitest / Playwright | 数秒 | システム全体 |

## ツール {#tooling}

| パッケージ | 役割 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | テストランナー。ネイティブ ESM、TypeScript 対応、高速。 |
| [`@omnitron-dev/testing`](./testing-package.md) | クロスランタイムヘルパー + 非同期プリミティブ + Titan 固有のテストグルー |
| [`@playwright/test`](https://playwright.dev/) | E2E ブラウザ自動化。Web アプリで使用します。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron を呼び出す React コンポーネント向けの `TestNetronProvider` |
| テストフィクスチャ用データベース | 実際のアプリケーションマイグレーションが適用された専用の PostgreSQL データベース。稼働中のデーモン用データベースは決して使用しません |

Omnitron の SQL 統合テストスイートは、テスト用 PostgreSQL サーバー上にスイートごとのデータベースを作成し、完了後に削除します。ワークスペース全体の実行では、`pnpm test:ci` がテスト用サービスを管理します。テストサーバーが見つからない場合は理由付きでスキップとして報告され、SQL の動作が合格した証拠にはなりません。

## ファイル配置 {#what-lives-where}

- **ユニットテスト + モジュールテスト**はコードの隣に配置します：`src/foo.ts` + `src/__tests__/foo.test.ts`。
- **統合テスト**は `<package>/test/` または `<app>/test/` に配置します。
- **E2E テスト**は `<app>/e2e/` に配置します（慣例として Playwright を使用）。
- **パフォーマンス + 負荷テスト**は `<package>/benchmark/` に配置します。

## 4つのガイドページ {#the-four-pages}

| ページ | 内容 |
| ---- | -------------- |
| [テストパッケージリファレンス](./testing-package.md) | `@omnitron-dev/testing` API — 非同期ヘルパー、ランタイムアダプター、モックプリミティブ |
| [統合テストパターン](./integration.md) | `createTestModule` + `createApplication()`、インメモリ DB、フェイククロック、データベースのクリーンアップ |
| [クロスランタイムテスト](./cross-runtime.md) | Node + Bun + Deno 上で同じテストソースを実行する |
| [React コンポーネントテスト](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、エラーバウンダリ |

さらに、モジュールごとのテストリファレンスもあります：
[Titan / テスト / モジュール](../titan/testing/modules.md) — そのページで扱う各モジュールのモックレシピを掲載しています。

## クイックリファレンス — レベル別のテスト例 {#quick-reference--one-test-per-level}

### ユニットテスト {#unit}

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

DI も非同期処理もモックも使わず、純粋に関数とその期待値だけを検証します。

### モジュールテスト {#module}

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

### 統合テスト {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    // Application.create() has no `overrides` option — use createTestModule()
    // with `providers` overrides and build the Application from it.
    const mod = createTestModule({
      modules:   [new AppModule()],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
    });
    const app = await mod.createApplication();
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await mod.cleanup();
    }
  });
});
```

実際の `Application`、実際の DI、実際のモジュール横断フローを使用し、最外部の連携（メーラー）のみをフェイク化します。

### E2Eテスト {#e2e}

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

実際のデーモン、実際の React アプリ、実際のブラウザを使用します。最も低速なレイヤーであるため、必要最小限に抑えて実行してください。

## モジュールごとのモック {#per-module-mocking}

17個のスタンドアロン Titan モジュールそれぞれについて、最も手軽にモックを作成する方法は [Titan / テスト / モジュール](../titan/testing/modules.md) にまとめられています。主なクイックリンクは以下のとおりです：

| モジュール | パターン |
| ------ | ------- |
| `ConfigModule` | `get: () => ...` を持つ `useValue` ConfigService |
| `LoggerModule` | `@omnitron-dev/titan/module/logger` の `createNullLogger()` |
| `TitanDatabaseModule` | インメモリ SQLite またはトランザクションロールバック付き Postgres |
| `TitanCacheModule` | インメモリ L1 のみ |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 定義済みのクレームを返す `useValue` JWT サービス |
| `TitanMetricsModule` | `'memory'` ストレージ。`recordTyped` スパイでアサート |
| `TitanHealthModule` | `'healthy'` を返す単一のインジケーター |

各モジュールのページには「最小限のモック（Smallest mock）」スニペットが用意されています。

## ベストプラクティス {#best-practices}

- **振る舞いを証明できる最も低いレベルでテストする。** 同じアサーションであれば、ユニットテストはモジュールテストに、モジュールテストは統合テストに優ります（速度が 1000 倍異なります）。
- **振る舞いの意図1つにつき1つのテストにする。** 複数の `expect` を書くことは問題ありませんが、1つのテストに複数の意図を混在させると失敗時の原因が読み取りにくくなります。
- **モジュールテストでは実際の DI を使う。** コンテナをモック化すると、本番環境で発生するワイヤリングのバグを見逃してしまいます。
- **統合テストでは実際の Application を使う。** ライフサイクルをモック化すると、実行順序のバグを見逃してしまいます。
- **DB テストではトランザクションロールバックを使う。** より高速で独立性が保たれ、クリーンアップのボイラープレートが不要になります。
- **テスト用の `Application.create` では `disableGracefulShutdown: true` を設定し**、シグナルハンドラの登録をスキップする。
- **テストを並列実行する。** Vitest はデフォルトで並列実行するため、テスト同士を独立させておきます（共有モジュール状態や共有 DB 行を持たないようにします）。

## アンチパターン {#anti-patterns}

- **フレームワークのモック化。** `Application` や `Container` をモック化すると、自分のコードではなくモックをテストしていることになります。
- **非同期処理のためのスリープ。** Vitest のフェイクタイマーまたは `await someEvent` を使用してください。`await delay(100)` は不安定なテスト（フレーク）の温床になります。
- **E2E テストのみの構成。** E2E は統合バグを検出できますが、開発ループを遅くします。アサーションはできるだけピラミッドの下位レベルに押し下げてください。
- **`dist/` 配下へのテストファイルの配置。** テストはソースから直接実行すべきです。コンパイル済みテストはソースと乖離する恐れがあります。

## 関連項目 {#see-also}

- [テストパッケージリファレンス](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / テスト](../titan/testing/overview.md) — フレームワークレベルのガイド
- [Titan / テスト / モジュール](../titan/testing/modules.md) — モジュールごとのモックレシピ
- [Netron React テスト](../frontend/netron/testing.md) — `TestNetronProvider`
