---
sidebar_position: 5
id: "ja/titan/di/multi-injection"
slug: "/ja/docs/titan/di/multi-injection"
title: "マルチインジェクション"
description: "1つのトークンに複数のプロバイダーを紐づける — プラグイン、バリデーター、ミドルウェアチェーンのための標準パターンです。"
locale: "ja"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# マルチインジェクション {#multi-injection}

マルチインジェクションとは、1つのトークンに対して複数のプロバイダーを登録する仕組みです。そのトークンを解決すると、登録されているすべてのプロバイダーの配列が返されます。これは、Titan におけるあらゆるプラグインパターンやレジストリパターンの基盤となる機能です。

## 基本パターン {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

（ランタイムでは `defineExisting` / `@Module` を通じて `useExisting` も受け付けられますが、`ProviderWithToken` の型定義ではエイリアス用プロパティの型は `useToken` となっています。）

コンシューマーは、`@omnitron-dev/titan/decorators` の `@InjectAll`（または `@InjectMany`）を使って配列を注入します。最初のプロバイダーのみを解決する `@Inject` は**使用しません**。

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

この配列には、`VALIDATORS` に対して登録されたすべてのプロバイダーが登録順に含まれます。非トランジェントなマルチプロバイダー登録には専用のプライベートな `Symbol` キャッシュキーが割り当てられるため、同一トークン上（または親コンテナ間）の複数プロバイダーが `instances` や `scopedInstances` 内で衝突することはありません。また、`resolveAll` および `resolveMany` は、シングルトンを登録元コンテナに保持したまま、継承されたスコープ付きリソースやリクエスト単位リソースの所有権を子コンテナに付与します。新しいモジュールに新しいバリデーターを追加しても、コンシューマーを変更せずにそのまま組み込むことができます。

> **`@Inject` / `resolve` ではなく `@InjectAll` / `resolveAll` を使用してください:**
> `@InjectAll(token)` および `@InjectMany(token)` は `@omnitron-dev/titan/decorators` からエクスポートされています（`@omnitron-dev/titan` のルートからはエクスポートされません）。
> プログラムから解決する場合は `container.resolveAll(VALIDATORS)` を呼び出してください。通常の `container.resolve(VALIDATORS)` は登録されたプロバイダーのうち**最初の1つだけ**を解決します。マルチトークンではないトークンにプログラムから登録する場合は、`container.register(token, provider, { multi: true })` の第3引数に `{ multi: true }` を渡すか（あるいは `createMultiToken<T>(name)` でトークンを作成して）ください。

## なぜ重要なのか {#why-this-matters}

代替案としてコンシューマー側でレジストリを管理する方法もありますが、それではコンシューマーとコントリビューターが密結合になり、新しいバリデーターを追加するたびにコンシューマーの修正が必要になってしまいます。マルチインジェクションを使えば、コンシューマーはトークンに依存し、コントリビューターもそのトークンに依存するだけになります。両者が直接結びつくことはありません。

このパターンは、利用側のサービスを編集することなく複数の機能モジュールから実装を追加できる、アプリケーション固有の拡張ポイントに適しています。

- **入力/ドメインバリデーター** — 各機能モジュールがルールを登録し、アプリケーションサービスがそれらすべてを実行します。
- **プラグインフックや監査シンク** — 各モジュールがオブザーバーを提供し、ディスパッチャーが登録されたすべてのハンドラーへファンアウトします。
- **レポート/エクスポートフォーマッター** — 各モジュールが出力形式に応じたフォーマッターを提供し、エクスポーターが `@InjectAll` 経由でそれらを収集します。

（なお、`titan-health`、Netron RPC ミドルウェア、イベントハンドラーなどの Titan 組み込みサブシステムでは、DI のマルチインジェクショントークンではなく、明示的なモジュールオプションやデコレーター/レジストリ API を使用します。）

## モジュールをまたいだマルチトークン {#cross-module-multi-tokens}

マルチトークンはモジュールをまたいで合成されます。モジュール A が2つのプロバイダーを登録し、モジュール B が1つ登録している場合、両方をインポートしたコンシューマーは3つすべてを受け取ります。

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

プロバイダーの集約は、`imports` の実行時の合成結果によって決まります。ルートから `ExtraValidatorsModule` を外せば、他のコードを一切変更することなく、`SignupService` が受け取るのはコアのバリデーターのみになります。

## 登録順序 {#order}

プロバイダーは、`imports` グラフに従ってモジュールが検出された順に登録されます。モジュール内では `providers` 配列の記述順に従って登録されます。この順序は決定論的ではあるもののインポート順に依存するため、順序が重要な場合（ミドルウェアチェーンなど）は明示的に指定してください。

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## オプショナルな空配列 {#optional-empty-arrays}

`VALIDATORS` にプロバイダーが1つも登録されていない場合、`container.resolveAll(VALIDATORS)` は空配列 `[]` を返します（一方、`container.resolve(VALIDATORS)` は `DependencyNotFoundError` をスローします）。プロバイダーがゼロのケースでも問題なく動作するよう、常に `resolveAll` / `@InjectAll` を使用してください。

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## マルチ登録と単一登録の混在 {#mixing-multi-and-single}

すでに単一登録が存在するトークンに対して `multi: true` のプロバイダーを登録すると、そのトークンの登録は、元のプロバイダーと新しいプロバイダーの両方を含むマルチプロバイダーのリストに変換されます（エラーはスローされません）。一方、`multi: true`（および `{ override: true }`）を指定せずに*2つ目*の単一プロバイダーを登録すると、`DuplicateRegistrationError` がスローされます。曖昧さを避けるため、各トークンは単一用かマルチ用（`createMultiToken<T>`）かのどちらかに一貫して運用してください。

## 実例 — アプリケーションのプラグイン/監査レジストリ {#a-real-example--health-indicators}

アプリケーション内で、独立したドメインモジュールが中央のサービスを変更せずに監査シンクやエクスポートプラグインを提供できるようにする例を考えてみましょう（なお、`titan-health` は DI のマルチトークンではなく、`HealthModule.forRoot({ indicators })`、`HealthModule.forFeature([...])`、または `healthService.registerIndicator(...)` を通じてインジケーターを明示的に登録します）。

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

ルートモジュールに `BillingAuditModule` を追加すると、`@InjectAll(AUDIT_SINKS)` を注入しているすべてのサービスに `BillingAuditSink` が提供されます。そのモジュールを削除すれば、コンシューマー側を一切変更せずにシンクを取り除けます。

## アンチパターン {#anti-patterns}

- **`multi: true` の指定漏れ:** `multi: true` を指定しない場合（または `container.register` に明示的に `{ multi: true }` を渡した `createMultiToken` を使わない場合）、`{ override: true }` を渡さない限り、2つ目の登録時に `DuplicateRegistrationError` がスローされます。
- **マルチトークンに対する `@Inject` / `container.resolve` の使用:** どちらも最初のプロバイダーのみを返します（また、未登録時は `resolve` がエラーをスローします）。必ず `@InjectAll`（`@omnitron-dev/titan/decorators` からインポート）および `container.resolveAll` を使用してください。
- **明示的な順序付けのない順序依存の実装:** `resolveAll` は呼び出しのたびに、登録順に並んだ新しい配列を返します。コンシューマー側で特定の順序を前提とする場合は、プロバイダー自身に順序情報（`priority` フィールドやソート処理など）を持たせてください。インポート順の偶然に頼るべきではありません。
