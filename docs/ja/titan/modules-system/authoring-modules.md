---
sidebar_position: 4
id: "ja/titan/modules-system/authoring-modules"
slug: "/ja/docs/titan/modules-system/authoring-modules"
title: "モジュールの作成"
description: "コミュニティと共有するための Titan モジュールを構築、パッケージ化、公開する方法を説明します。"
locale: "ja"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "e4fe0b46b191a153"
---

# モジュールの作成 {#authoring-a-module}

これは、Titan モジュールを構築するための標準的なレシピです。すべての公式 `titan-*` パッケージはこのテンプレートから構築されており、採用に値するコミュニティモジュールもすべて同じ構成に従います。

目標は、**公式モジュールと同じように見え、同じように動作するモジュール**を作成することです。つまり、型付きの `forRoot` オプション、ライフサイクルに対応したサービス、エクスポートされたトークンを備え、同じ形式でドキュメント化されており、既存のアプリケーションへ違和感なく組み込める状態を目指します。

## Titan における「モジュール」とは {#what-a-module-means-in-titan}

モジュールとは、`@Module` デコレーターが付与されたクラスであり、以下の役割を持ちます。

1. **プロバイダーの宣言** — コンテナに提供するサービスを定義します。
2. **エクスポートの宣言** — インポート元から参照可能なプロバイダーを定義します。
3. **（任意）`forRoot`（および `forRootAsync`）の提供** — `DynamicModule` を返す静的ファクトリメソッドとして、呼び出し側から渡されたオプションに基づいてプロバイダーを構成します。

このパターンにより、各 Titan アプリケーションは必要な設定でモジュール群を組み合わせることができ、同じコードで異なるバインディングを実現できます。

## パッケージのスケルトン {#package-skeleton}

次のディレクトリ構成から始めましょう。

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module クラスと forRoot
  - `foo.service.ts` — 利用者に公開するメインサービス
  - `foo.types.ts` — パブリック型（オプション、インターフェース）
  - `foo.tokens.ts` — すべてのエクスポート用の DI トークン
  - `foo.decorators.ts` — 任意: 必要に応じてデコレーターを定義
  - `index.ts` — パブリックバレル
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` の基本設定 {#packagejson-essentials}

```json
{
  "name": "@your-scope/titan-foo",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
  },
  "peerDependencies": {
    "@omnitron-dev/titan": "^0.1.0"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json"
  }
}
```

**必ず** `@omnitron-dev/titan` を `peerDependency` として宣言してください。通常の dependency には決してしないでください。そうしないと、利用者の環境にフレームワークのコピーが 2 つ存在することになり、DI が静かに壊れてしまいます。

## ステップ 1 — オプションインターフェースを定義する {#step-1--define-the-options-interface}

すべてのモジュールの `forRoot` は、単一のオプションオブジェクトを受け取ります。このインターフェースは `*.types.ts` に配置します。

```typescript
// src/foo.types.ts

export interface IFooModuleOptions {
  /** Required: API key for the upstream service */
  apiKey: string;

  /** Optional: request timeout in milliseconds */
  timeoutMs?: number;

  /** Optional: enable verbose logging */
  debug?: boolean;

  /** Optional: make module global */
  isGlobal?: boolean;
}

export interface IFooModuleAsyncOptions {
  imports?: any[];
  useFactory?: (...args: any[]) => Promise<IFooModuleOptions> | IFooModuleOptions;
  inject?: any[];
  isGlobal?: boolean;
}
```

命名規則は以下のとおりです。

- インターフェース名 = `I` + モジュール名 + `ModuleOptions`
- 非同期バリアント = 同上 + `Async`
- すべてのフィールドを JSDoc でドキュメント化する
- 任意フィールドは `?` で終わらせ、必須フィールドには付けない

## ステップ 2 — DI トークンを定義する {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

利用者が実装本体を読み込まずにトークンだけをインポートできるよう、トークンは専用ファイルに配置します。

## ステップ 3 — サービスを作成する {#step-3--write-the-service}

```typescript
// src/foo.service.ts

import { Injectable, Inject } from '@omnitron-dev/titan';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule }
  from '@omnitron-dev/titan/module/logger';
import { FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import type { IFooModuleOptions } from './foo.types.js';

@Injectable()
export class FooService {
  private readonly logger;

  constructor(
    @Inject(FOO_OPTIONS_TOKEN)        private readonly options: IFooModuleOptions,
    @Inject(LOGGER_SERVICE_TOKEN)     loggerModule: ILoggerModule,
  ) {
    this.logger = loggerModule.getLogger().child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug('fetch', { path });
    }
    // …actual work using this.options.apiKey, this.options.timeoutMs
    return { path };
  }

  // Lifecycle hooks — implement if the service holds external state
  async onInit(): Promise<void> {
    // E.g. validate credentials before serving traffic
  }

  async onDestroy(): Promise<void> {
    // E.g. close connections / drain queues
  }
}
```

**主な規約:**

- コンテナが解決できるように `@Injectable()` を付与します。
- オプションバンドルは専用のトークン経由でインジェクトします。`IFooModuleOptions` を直接インジェクトしてはいけません。
- モジュールの動作を利用者が確認できるよう、ロガーをインジェクトします。
- サービスがリソースを保持する場合は、ライフサイクルインターフェース（`OnInit`、`OnStart`、`OnStop`、`OnDestroy`）を実装します。

## ステップ 4 — モジュールクラスを作成する {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN, FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import { FooService } from './foo.service.js';
import type { IFooModuleOptions, IFooModuleAsyncOptions } from './foo.types.js';

@Module({})
export class TitanFooModule {
  /**
   * Configure FooModule with static options.
   */
  static forRoot(options: IFooModuleOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      providers: [
        { provide: FOO_OPTIONS_TOKEN, useValue: options },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }

  /**
   * Configure FooModule with async options — resolves options via
   * a factory that can inject other providers.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        {
          provide:    FOO_OPTIONS_TOKEN,
          useFactory: options.useFactory!,
          inject:     options.inject ?? [],
        },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

クラス上の **`@Module({})` は意図的に空**にしています。`forRoot`/`forRootAsync` メソッドが呼び出し時に実際のプロバイダーリストを含む `DynamicModule` を生成します。

## ステップ 5 — パブリックバレルを作成する {#step-5--write-the-public-barrel}

```typescript
// src/index.ts

export { TitanFooModule } from './foo.module.js';
export { FooService } from './foo.service.js';
export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';
export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
} from './foo.tokens.js';

// Decorators, if any:
// export { Foo } from './foo.decorators.js';
```

真にパブリックなものだけをエクスポートします。内部ヘルパーはエクスポートしないままにします。

## ステップ 6 — 利用者向けの README を作成する {#step-6--write-the-consumer-facing-readme}

README はパブリックなコントラクトです。以下のスケルトン（すべての公式モジュールで使用されているものと同じ形式）を使用してください。

```markdown
# @your-scope/titan-foo

> One-sentence description.

## Install

\`\`\`bash
pnpm add @your-scope/titan-foo @omnitron-dev/titan
\`\`\`

## Quickstart

\`\`\`typescript
import { TitanFooModule } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
})
class AppModule {}
\`\`\`

## Options

| Option       | Type     | Default | Description |
| ------------ | -------- | ------- | ----------- |
| `apiKey`     | string   | —       | …           |
| `timeoutMs`  | number   | 5000    | …           |

## Services

| Class         | Token                  | Purpose |
| ------------- | ---------------------- | ------- |
| `FooService`  | `FOO_SERVICE_TOKEN`    | …       |

## Lifecycle

…

## Anti-patterns

…
```

## オプション — 非同期オプションパターン {#optional--async-options-patterns}

`ConfigModule` や他の非同期ソースからオプションを読み込む必要があるモジュール向けに、`forRootAsync` はいくつかのファクトリ方式をサポートしています。

### `useFactory`（最も一般的） {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — 独自の依存関係を持つファクトリ向け {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — ファクトリクラスがすでにプロバイドされている場合 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## オプション — デコレーター {#optional--decorators}

モジュールでデコレーター（例: `@FooCache`、`@FooLog`）があると便利な場合は、`src/foo.decorators.ts` に配置します。

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

メソッドレベルのデコレーターの場合は、`@omnitron-dev/titan/decorators` の `createMethodInterceptor` パターンに従ってください。

## オプション — ヘルスインジケーター {#optional--health-indicator}

モジュールが外部の依存先と通信する場合は、利用者が [`titan-health`](../modules/health.mdx) に登録できるよう、ヘルスインジケーターを同梱してください。

```typescript
// src/foo.health.ts

import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator, HealthIndicatorResult }
  from '@omnitron-dev/titan-health';

@Injectable()
export class FooHealthIndicator implements IHealthIndicator {
  name = 'foo';

  constructor(private readonly foo: FooService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await this.foo.ping();
      return { status: 'healthy' };
    } catch (e) {
      return { status: 'unhealthy', message: String(e) };
    }
  }
}
```

これは `FooHealthIndicator` と `FOO_HEALTH_INDICATOR_TOKEN` としてエクスポートします。

## モジュール規約チェックリスト {#module-conventions-checklist}

モジュールを公開する準備ができたら、以下を確認してください。

- [ ] `@omnitron-dev/titan` が（`dependency` ではなく）`peerDependency` になっている
- [ ] モジュールクラス名が `TitanFooModule` である（公式の命名規則と一致）
- [ ] `forRoot(options)` が明示的な `providers` / `exports` を持つ `DynamicModule` を返す
- [ ] 他モジュールからオプションを取得できる場合、`forRootAsync(options)` が実装されている
- [ ] すべてのパブリックエクスポートが `index.ts` にあり、深いパスのインポートによる意図しない公開がない
- [ ] すべての DI トークンに型が付いている（`createToken<T>(name)`）
- [ ] メインサービスに `@Injectable()` が付いている
- [ ] 状態管理が必要な箇所にライフサイクルフック（`onInit`/`onStart`/`onStop`/`onDestroy`）が実装されている
- [ ] オプションインターフェースが JSDoc で完全にドキュメント化されている
- [ ] README が公式モジュールの形式に従っている
- [ ] 外部依存先を持つモジュールの場合、ヘルスインジケーターがエクスポートされている
- [ ] テストスイートが正常系・ライフサイクル・エラーケースを網羅している

## 公開 {#publishing}

自分のモジュールを公開する前に、パッケージの内容を確認してください。スコープを管理できるレジストリを選択してください。[Omnitron リーダー](../../getting-started/package-registry.md#access)はダウンロード権限のみを持ちます。

```bash
pnpm build
npm pack --dry-run
```

Titan ドキュメントに掲載するには、次の手順を行います。

1. [コミュニティモジュール](../modules/community.mdx) にパッケージ URL と 1 行の目的説明を追加します。
2. リポジトリ、メンテナンスのコミットメント、およびドキュメント／テストへのリンクを記載して、`omnitron-dev/omni` に対して PR を作成します。

## 実践例 — 完全な `titan-foo` {#worked-example--complete-titan-foo}

すべてを組み合わせると次のようになります。

```typescript
// src/index.ts (final state)

export { TitanFooModule }       from './foo.module.js';
export { FooService }           from './foo.service.js';
export { FooHealthIndicator }   from './foo.health.js';

export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
  FOO_HEALTH_INDICATOR_TOKEN,
} from './foo.tokens.js';

export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';

export { InjectFoo } from './foo.decorators.js';
```

利用側:

```typescript
import { TitanFooModule, InjectFoo, type FooService } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
  providers: [MyService],
})
class AppModule {}

@Injectable()
class MyService {
  constructor(@InjectFoo() private readonly foo: FooService) {}

  async fetchSomething() {
    return this.foo.fetch('/data');
  }
}
```

モジュールを使用する利用者が、それが公式のものかコミュニティのものか見分けられないレベルであること。それが目指す基準です。

## 関連項目 {#see-also}

- [モジュールシステム / モジュールの定義](./defining-modules.md) — モジュールの基礎
- [モジュールシステム / 動的モジュール](./dynamic-modules.md) — `forRoot` / `forRootAsync` パターン
- [コミュニティモジュール](../modules/community.mdx) — カタログへのモジュール登録方法
- [テスト / モジュール](../testing/modules.md) — 利用者が信頼できるモジュール向けテストの作成方法
