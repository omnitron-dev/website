---
sidebar_position: 4
id: "ja/titan/modules-system/authoring-modules"
slug: "/ja/docs/titan/modules-system/authoring-modules"
title: "モジュールの作成"
description: "コミュニティと共有するために Titan モジュールを構築、パッケージ化、および公開する方法を解説します。"
locale: "ja"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# モジュールの作成 {#authoring-a-module}

これは、Titan モジュールを構築するための標準的なレシピです。すべての公式 `titan-*` パッケージはこのテンプレートから構築されており、採用する価値のあるコミュニティモジュールもすべて同じ構成に従います。

目標は、**公式モジュールと同じように見え、同じように振る舞うモジュール**を作成することです。型付きの `forRoot` オプション、ライフサイクルに対応したサービス、エクスポートされたトークンを備え、同じ形式でドキュメント化されており、既存のアプリケーションへ違和感なく組み込める状態を目指します。

## Titan における「モジュール」とは {#what-a-module-means-in-titan}

モジュールとは、`@Module` デコレーターが付与されたクラスであり、次の役割を持ちます。

1. **プロバイダーの宣言** — コンテナーに提供するサービスを定義します。
2. **エクスポートの宣言** — インポート元のモジュールから参照できるプロバイダーを定義します。
3. **オプションで `forRoot`（および `forRootAsync`）の提供** — 呼び出し元から渡されたオプションに基づいてプロバイダーを構成し、`DynamicModule` を返す静的ファクトリを提供します。

このパターンにより、各 Titan アプリケーションは同じコードを使いながら異なるバインディングで必要なモジュール群を構成できます。

## パッケージのスケルトン {#package-skeleton}

次のディレクトリ構成から始めます。

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module クラスと forRoot
  - `foo.service.ts` — 利用者に公開されるメインサービス
  - `foo.types.ts` — パブリック型（オプション、インターフェース）
  - `foo.tokens.ts` — すべてのエクスポート用の DI トークン
  - `foo.decorators.ts` — 任意: 必要に応じてデコレーターを配置
  - `index.ts` — パブリックバレル
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` の基本事項 {#packagejson-essentials}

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

**必ず** `@omnitron-dev/titan` を `peerDependency` として宣言してください。通常の依存関係（`dependencies`）には絶対に指定しないでください。そうしないと、利用者の環境でフレームワークのコピーが 2 つ存在することになり、DI が静かに破損してしまいます。

## ステップ 1 — オプションインターフェースの定義 {#step-1--define-the-options-interface}

すべてのモジュールの `forRoot` は、単一のオプションオブジェクトを受け取ります。このインターフェースは `*.types.ts` に記述します。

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

import type { ModuleAsyncOptions, AsyncOptionsFactory } from '@omnitron-dev/titan/nexus';

export interface IFooOptionsFactory extends AsyncOptionsFactory<IFooModuleOptions> {
  createOptions(): Promise<IFooModuleOptions> | IFooModuleOptions;
}

export interface IFooModuleAsyncOptions extends ModuleAsyncOptions<IFooModuleOptions, IFooOptionsFactory> {}
```

命名規則は次のとおりです。

- インターフェース名 = `I` + モジュール名 + `ModuleOptions`
- 非同期バリアント = 上記と同じ名前に `Async` を付与
- すべてのフィールドに JSDoc でドキュメントを記述
- 任意項目には `?` を付け、必須フィールドには付けない

## ステップ 2 — DI トークンの定義 {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

利用者が実装本体を読み込まずにトークンだけをインポートできるよう、トークンは専用のファイルに配置します。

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
      this.logger.debug({ path }, 'fetch');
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

- コンテナーが解決できるように `@Injectable()` を付与します。
- オプション一式は専用のトークン経由で注入します。`IFooModuleOptions` を直接注入することは**絶対にしないでください**。
- モジュールの動作状況を利用者が把握できるよう、ロガーを注入します。
- リソースを保持するサービスにはプロバイダーのライフサイクルフック（`OnInit`、`OnDestroy` / `dispose`）を実装し、モジュールが外部ライフサイクルを管理する場合は `@Module` クラス（`IModule`）にモジュールフック（`onStart`、`onStop`）を実装します。

## ステップ 4 — モジュールクラスの実装 {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createAsyncOptionsProvider } from '@omnitron-dev/titan/nexus';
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
   * Configure FooModule with async options — supports `useFactory`,
   * `useClass`, and `useExisting` via `createAsyncOptionsProvider`.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        ...createAsyncOptionsProvider(FOO_OPTIONS_TOKEN, options),
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

クラス上の **`@Module({})` は意図的に空にしています**。`forRoot`/`forRootAsync` メソッドが呼び出し時に実際のプロバイダー一覧を含む `DynamicModule` を生成するためです。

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

真にパブリックなものだけをエクスポートしてください。内部ヘルパーはエクスポートしないままにします。

## ステップ 6 — 利用者向け README の作成 {#step-6--write-the-consumer-facing-readme}

README はパブリックな契約です。次のスケルトン（すべての公式モジュールで使用されているものと同じ形式）を使用してください。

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

`ConfigModule` やその他の非同期ソースからオプションを読み込む必要があるモジュールでは、`forRootAsync` が複数のファクトリをサポートしています。

### `useFactory`（最も一般的） {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — 独自の依存関係を持つファクトリ向け {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — ファクトリクラスがすでに提供されている場合 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## オプション — デコレーター {#optional--decorators}

モジュールでデコレーター（例：`@FooCache`、`@FooLog`）があると便利な場合は、`src/foo.decorators.ts` に配置します。

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

また、メソッドレベルのデコレーターについては、`@omnitron-dev/titan/decorators` の `createMethodInterceptor` パターンに従ってください。

## オプション — ヘルスインジケーター {#optional--health-indicator}

モジュールが外部の依存先と通信する場合は、利用者が [`titan-health`](../modules/health.mdx) に登録できるよう、ヘルスインジケーターも同梱してください。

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

`FooHealthIndicator` および `FOO_HEALTH_INDICATOR_TOKEN` としてエクスポートします。

## モジュール規約チェックリスト {#module-conventions-checklist}

モジュールを公開する準備ができたら、次の項目を確認してください。

- [ ] `@omnitron-dev/titan` が `dependency` ではなく `peerDependency` になっている
- [ ] モジュールクラス名が `TitanFooModule`（公式の命名規則に準拠）になっている
- [ ] `forRoot(options)` が明示的な `providers` / `exports` を持つ `DynamicModule` を返している
- [ ] 別のモジュールからオプションを取得できる場合は `forRootAsync(options)` が実装されている
- [ ] すべてのパブリックエクスポートが `index.ts` にまとまっており、深いインポート経由で内部実装が漏れていない
- [ ] すべての DI トークンが型付けされている（`createToken<T>(name)`）
- [ ] メインサービスに `@Injectable()` が付与されている
- [ ] 状態管理が必要な箇所にライフサイクルフック（プロバイダーには `onInit` / `onDestroy`、`@Module` クラスには `onStart` / `onStop`）が実装されている
- [ ] オプションインターフェースが JSDoc で完全にドキュメント化されている
- [ ] README が公式モジュールと同じ形式に従っている
- [ ] 外部依存先を所有するモジュールの場合、ヘルスインジケーターがエクスポートされている
- [ ] テストスイートが正常系・ライフサイクル・エラーケースを網羅している

## 公開 {#publishing}

独自のモジュールを公開する前に、パッケージの内容を確認してください。スコープを管理できるレジストリを選択してください。[Omnitron の閲覧者](../../getting-started/package-registry.md#access)にはダウンロード権限のみが付与されています。

```bash
pnpm build
npm pack --dry-run
```

Titan ドキュメントへの掲載手順：

1. [コミュニティモジュール](../modules/community.mdx) に、パッケージの URL と 1 行の目的説明を記載したエントリを追加します。
2. リポジトリへの参照、メンテナンスへのコミットメント、およびドキュメント / テストへのリンクを添えて、`omnitron-dev/omni` に対して PR を作成します。

## 実践例 — 完全な `titan-foo` モジュール {#worked-example--complete-titan-foo}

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

モジュールを使う利用者が、公式モジュールかコミュニティモジュールかを意識せずに済むこと。それが目指すべき水準です。

## 関連項目 {#see-also}

- [モジュールシステム / モジュールの定義](./defining-modules.md) — モジュールの基礎
- [モジュールシステム / 動的モジュール](./dynamic-modules.md) — `forRoot` / `forRootAsync` パターン
- [コミュニティモジュール](../modules/community.mdx) — カタログへのモジュール登録方法
- [テスト / モジュール](../testing/modules.md) — 利用者が信頼できるモジュール向けテストの作成方法
