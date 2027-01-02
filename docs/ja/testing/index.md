---
sidebar_position: 1
id: "ja/testing/index"
slug: "/ja/docs/testing"
title: "概要"
description: "このスタックで構築されたアプリのテスト方法 — ユニット、結合、クロスランタイム、E2E。"
locale: "ja"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# テスト {#testing}

このスタックにおけるテストの実践ガイドです。単一クラスのユニットテストから、実際の Netron クライアントを通じて本物の React アプリを動かす E2E テストまで、4つのレベルを解説します。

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
| **ユニット** | 単一のクラス / 関数 | Vitest | μs–ms | 純粋なロジック |
| **モジュール** | DI グラフ + モック | Vitest + `Container` / `createTestModule` | ms | サービス間の連携 |
| **結合** | 実際のアプリ、インメモリインフラ | Vitest + Titan テストユーティリティ | 数十 ms | モジュール間のフロー |
| **E2E** | 実際のデーモン、実際のクライアント | Vitest / Playwright | 秒単位 | システム全体 |

## ツール構成 {#tooling}

| パッケージ | 役割 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | テストランナーです。ネイティブ ESM、TypeScript に対応し、高速に動作します。 |
| [`@omnitron-dev/testing`](./testing-package.md) | クロスランタイムヘルパー + 非同期プリミティブ + Titan 固有のテスト用グルーコード |
| [`@playwright/test`](https://playwright.dev/) | E2E ブラウザ自動テストです。Web アプリで使用します。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron を呼び出す React コンポーネント向けの `TestNetronProvider` |
| テストフィクスチャ用データベース | 実際のアプリケーションマイグレーションを適用した専用の PostgreSQL データベースです。実行中のデーモン用データベースは決して使用しません |

Omnitron の SQL 結合テストスイートは、テスト用 PostgreSQL サーバー上にスイートごとのデータベースを作成し、完了後に削除します。`pnpm test:ci` はワークスペース全体の実行におけるテストサービスを管理します。テストサーバーが存在しない場合は理由付きでスキップとして報告されます。これは SQL の動作がパスしたことの証明にはなりません。

## ファイルの配置場所 {#what-lives-where}

- **ユニット + モジュールテスト** はコードと同じ場所に配置します: `src/foo.ts` +
  `src/__tests__/foo.test.ts`。
- **結合テスト** は `<package>/test/` または `<app>/test/` に配置します。
- **E2E テスト** は `<app>/e2e/`（慣例として Playwright を使用）に配置します。
- **パフォーマンス + 負荷** テストは `<package>/benchmark/` に配置します。

## 4つのリファレンスページ {#the-four-pages}

| ページ | 内容 |
| ---- | -------------- |
| [Testing パッケージリファレンス](./testing-package.md) | `@omnitron-dev/testing` API — 非同期ヘルパー、ランタイムアダプター、モックプリミティブ |
| [結合テストパターン](./integration.md) | `createTestModule`、`Application.create()`、インメモリ DB、フェイククロック、データベースクリーンアップ |
| [クロスランタイムテスト](./cross-runtime.md) | 同じテストソースを Node + Bun + Deno 上で実行 |
| [React コンポーネントテスト](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、エラーバウンダリ |

さらに、モジュール別のテストリファレンスとして
[Titan / テスト / モジュール](../titan/testing/modules.md) があり、
各モジュールのモックレシピを掲載しています。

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

DI も非同期処理もモックも使わず、関数とその期待値だけを記述します。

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

DI コンテナは実際のものを使用し、依存関係はオーバーライド機構によってモックに差し替えます。

### 結合 {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = new Application({
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    await app.start();

    try {
      const users  = app.container.resolve(UsersService);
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

実際の `Application`、実際の DI、実際のモジュール間フローを使用し、最外層の連携（メーラー）のみをフェイクにします。（`app.resolve()` は同期メソッドです。非同期ファクトリプロバイダーには `await app.resolveAsync()` を使用してください。）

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

実際のデーモン、実際の React アプリ、実際のブラウザを使用します。最も低速なレイヤーであるため、実行は最小限にとどめます。

## モジュール別のモック作成 {#per-module-mocking}

17個のスタンドアロン Titan モジュールそれぞれについて、最も手軽にモックを作成する方法は
[Titan / テスト / モジュール](../titan/testing/modules.md) にまとめています。
主な抜粋は以下のとおりです：

| モジュール | パターン |
| ------ | ------- |
| `ConfigModule` | `get: () => ...` を持つ `useValue` の ConfigService |
| `LoggerModule` | `@omnitron-dev/titan/module/logger` の `createNullLogger()` |
| `TitanDatabaseModule` | インメモリ SQLite またはトランザクションロールバックを用いた Postgres |
| `TitanCacheModule` | インメモリ L1 のみ |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 定義済みのクレームを返す `useValue` の JWT サービス |
| `TitanMetricsModule` | `'memory'` ストレージを使用し、`recordTyped` スパイでアサート |
| `TitanHealthModule` | `'healthy'` を返す単一のインジケーター |

各モジュールのページには「最小限のモック」スニペットが用意されています。

## ベストプラクティス {#best-practices}

- **振る舞いを証明できる最も低いレベルでテストする。** 同じアサーションであれば、
  結合テストよりモジュールテスト、モジュールテストよりユニットテストのほうが
  1000 倍高速です。
- **1つの振る舞いの意図に対して1つのテストにする。** 複数の `expect` を書くこと自体は
  問題ありませんが、1つのテストに複数の意図を詰め込むと失敗時の原因が読み取りにくくなります。
- **モジュールテストには実際の DI を使う。** コンテナ自体をモックすると、
  本番環境で発生するワイヤリングのバグを見逃してしまいます。
- **結合テストには実際の Application を使う。** ライフサイクルをモックすると、
  実行順序に関するバグを見逃してしまいます。
- **DB テストにはトランザクションロールバックを使う。** より高速で分離性が高く、
  クリーンアップの定型コードも不要になります。
- テスト用の `Application.create` では **`processHandlers: false`**（必要に応じて `disableGracefulShutdown: true` と併用）を指定し、
  `SIGINT`/`SIGTERM` シグナルハンドラーの登録をスキップします。
- **テストを並列実行する。** Vitest はデフォルトで並列実行を行います。共有のモジュール状態や
  共有の DB 行を持たせないようにして、テストの独立性を保ってください。

## アンチパターン {#anti-patterns}

- **フレームワークをモックする。** `Application` や `Container` をモックすると、
  自分のコードではなくモックをテストしていることになります。
- **非同期処理の待機にスリープを使う。** Vitest のフェイクタイマーや
  `await someEvent` を使用してください。`await delay(100)` はテストが不安定になる（フレークが発生する）温床です。
- **E2E テストのみに頼る。** E2E は結合バグを検出できますが、開発ループを遅くします。
  アサーションはテストピラミッドの下位へ押し下げてください。
- **`dist/` と並べてテストファイルを配置する。** テストはソースから直接実行すべきであり、
  コンパイル済みテストはソースと乖離する原因になります。

## 関連項目 {#see-also}

- [Testing パッケージリファレンス](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / テスト](../titan/testing/overview.md) — フレームワークレベルのガイド
- [Titan / テスト / モジュール](../titan/testing/modules.md) — モジュール別のモックレシピ
- [Netron React テスト](../frontend/netron/testing.md) — `TestNetronProvider`
