---
sidebar_position: 4
id: "ja/titan/modules-system/authoring-modules"
slug: "/ja/docs/titan/modules-system/authoring-modules"
title: "モジュールの作成"
description: "コミュニティと共有するために Titan モジュールを構築、パッケージ化、および公開する方法について説明します。"
locale: "ja"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "55a4b1dbad4d9ab9"
---

# モジュールの作成 {#authoring-a-module}

これは、Titan モジュールを構築するための標準的なレシピです。すべての公式 `titan-*` パッケージはこのテンプレートから構築されており、採用に値するコミュニティモジュールもすべて同じ構成に従います。

目標は、**公式モジュールと同じ見た目と振る舞いを持つモジュール**を作ることです。型付きの `forRoot` オプション、ライフサイクルを認識するサービス、エクスポートされたトークンを備え、同じ形式でドキュメント化されており、既存のアプリケーションへ違和感なく組み込める状態を目指します。

## Titan における「モジュール」の意味 {#what-a-module-means-in-titan}

モジュールとは、`@Module` デコレーターが付与されたクラスであり、次の役割を持ちます。

1. **プロバイダーの宣言** — コンテナーに提供するサービスです。
2. **エクスポートの宣言** — インポート側から参照可能なプロバイダーです。
3. **オプションでの `forRoot`（および `forRootAsync`）の提供** — 呼び出し元から渡されたオプションをもとにプロバイダーを構成し、`DynamicModule` を返す静的ファクトリーです。

このパターンにより、各 Titan アプリケーションは同じコードのまま異なるバインディングを用いて、必要な構成でモジュールのセットを組み立てることができます。

## パッケージのスケルトン {#package-skeleton}

次のレイアウトから始めます。

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module クラス + forRoot
  - `foo.service.ts` — 利用者に公開されるメインサービス
  - `foo.types.ts` — パブリック型（オプション、インターフェース）
  - `foo.tokens.ts` — 各エクスポート用の DI トークン
  - `foo.decorators.ts` — オプション：必要に応じてデコレーターを配置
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

`@omnitron-dev/titan` は**必ず** `peerDependency` として宣言してください。通常の dependency として宣言してはいけません。そうしないと、利用者側でフレームワークのコピーが 2 つ存在することになり、DI が静かに破綻します。

## ステップ 1 — オプションインターフェースの定義 {#step-1--define-the-options-interface}

すべてのモジュールの `forRoot` は単一のオプションオブジェクトを受け取ります。このインターフェースは `*.types.ts` に配置します。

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

命名規則：

- インターフェース名 = `I` + モジュール名 + `ModuleOptions`
- 非同期バリアント = 同上 + `Async`
- すべてのフィールドに JSDoc でドキュメントを記載する
- オプション項目は末尾に `?` を付け、必須フィールドには付けない

## ステップ 2 — DI トークンの定義 {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

トークンを専用ファイルに分離することで、利用者が実装を読み込むことなくトークンだけをインポートできるようになります。

## ステップ 3 — サービスの実装 {#step-3--write-the-service}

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
    this.logger = loggerModule.child({ context: 'FooService' });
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

**主な規約：**

- コンテナーが解決できるよう `@Injectable()` を付与します。
- オプションバンドルは専用のトークン経由で注入し、`IFooModuleOptions` を直接注入しては**いけません**。
- 利用者がモジュールの動作を確認できるようロガーを注入します。
- サービスがリソースを保持する場合はプロバイダーのライフサイクルフック（`OnInit`、`OnDestroy` / `dispose`）を実装し、モジュールが外部のライフサイクルを管理する場合は `@Module` クラス（`IModule`）にモジュールフック（`onStart`、`onStop`）を実装します。

## ステップ 4 — モジュールクラスの実装 {#step-4--write-the-module-class}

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

クラスの **`@Module({})` は意図的に空にしています**。`forRoot`/`forRootAsync` メソッドが呼び出し時に実際のプロバイダー一覧を含む `DynamicModule` を生成するためです。

## ステップ 5 — パブリックバレルの作成 {#step-5--write-the-public-barrel}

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

真に公開すべきものだけをエクスポートしてください。内部ヘルパーはエクスポートしないままにします。

## ステップ 6 — 利用者向け README の作成 {#step-6--write-the-consumer-facing-readme}

README は公開コントラクトです。次のスケルトン（すべての公式モジュールで使用されているものと同じ形式）を使用してください。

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

## オプション — 非同期オプションのパターン {#optional--async-options-patterns}

`ConfigModule` やその他の非同期ソースからオプションを読み込む必要があるモジュール向けに、`forRootAsync` は複数のファクトリーをサポートしています。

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

### `useClass` — 独自の依存関係を持つファクトリー向け {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — ファクトリークラスがすでに提供されている場合 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## オプション — デコレーター {#optional--decorators}

モジュールにデコレーター（例：`@FooCache`、`@FooLog`）があると便利な場合は、`src/foo.decorators.ts` に配置します。

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

また、メソッドレベルのデコレーターについては、`@omnitron-dev/titan/decorators` の `createMethodInterceptor` パターンに従ってください。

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

`FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN` としてエクスポートします。

## モジュール規約チェックリスト {#module-conventions-checklist}

モジュールを公開する準備ができたら、次の点を確認してください。

- [ ] `@omnitron-dev/titan` が（`dependency` ではなく）`peerDependency` になっている
- [ ] モジュールクラス名が `TitanFooModule` になっている（公式の命名規則に一致）
- [ ] `forRoot(options)` が明示的な `providers` / `exports` を持つ `DynamicModule` を返す
- [ ] 別のモジュールからオプションを取得できる場合は `forRootAsync(options)` が存在する
- [ ] すべてのパブリックエクスポートが `index.ts` にあり、ディープインポート経由で内部実装が漏れていない
- [ ] すべての DI トークンに型が付けられている（`createToken<T>(name)`）
- [ ] メインサービスに `@Injectable()` が付与されている
- [ ] 状態管理で必要な箇所にライフサイクルフック（プロバイダーでは `onInit` / `onDestroy`、`@Module` クラスでは `onStart` / `onStop`）が実装されている
- [ ] オプションインターフェースが JSDoc で完全にドキュメント化されている
- [ ] README が公式モジュールの形式に従っている
- [ ] モジュールが外部依存先を管理している場合、ヘルスインジケーターがエクスポートされている
- [ ] テストスイートが正常系、ライフサイクル、エラーケースを網羅している

## 公開 {#publishing}

独自のモジュールを公開する前に、パッケージの内容を確認してください。スコープを管理できるレジストリを選択してください。[Omnitron リーダー](../../getting-started/package-registry.md#access)はダウンロード権限のみを持ちます。

```bash
pnpm build
npm pack --dry-run
```

Titan ドキュメントへの掲載手順：

1. パッケージの URL と 1 行の目的を記載したエントリを [コミュニティモジュール](../modules/community.mdx) に追加します。
2. リポジトリへの参照、メンテナンスのコミットメント、およびドキュメント／テストへのリンクを添えて、`omnitron-dev/omni` に対して PR を作成します。

## 実践例 — 完全な `titan-foo` {#worked-example--complete-titan-foo}

すべてをまとめると次のようになります。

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

利用側のコード：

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

モジュールを利用する側からは、それが公式のものかコミュニティ製のものか区別がつかない状態であるべきです。それが目指す基準です。

## 関連項目 {#see-also}

- [モジュールシステム / モジュールの定義](./defining-modules.md) — モジュールの基礎
- [モジュールシステム / 動的モジュール](./dynamic-modules.md) — forRoot / forRootAsync パターン
- [コミュニティモジュール](../modules/community.mdx) — カタログへのモジュールの登録方法
- [テスト / モジュール](../testing/modules.md) — 利用者が信頼できるモジュールのテストの書き方
