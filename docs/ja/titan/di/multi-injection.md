---
sidebar_position: 5
id: "ja/titan/di/multi-injection"
slug: "/ja/docs/titan/di/multi-injection"
title: "マルチインジェクション"
description: "1つのトークンに複数のプロバイダーを紐づける — プラグイン、バリデーター、ミドルウェアチェーンのための標準的なパターンです。"
locale: "ja"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# マルチインジェクション {#multi-injection}

マルチインジェクションとは、1つのトークンに対して複数のプロバイダーを登録する仕組みです。トークンを解決すると、登録されたすべてのプロバイダーの配列が返されます。これは Titan におけるあらゆるプラグインやレジストリパターンの基盤となっています。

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

（実行時には `defineExisting` / `@Module` を介して `useExisting` も受け入れられますが、`ProviderWithToken` ではエイリアスプロパティを `useToken` として型定義しています。）

コンシューマーは `@omnitron-dev/titan/decorators` の `@InjectAll`（または `@InjectMany`）を使って配列をインジェクトします。最初のプロバイダーしか解決しない `@Inject` では**ありません**：

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

この配列には `VALIDATORS` に対して登録されたすべてのプロバイダーが、登録順に含まれます。非トランジェントなマルチプロバイダー登録にはプライベートの `Symbol` キャッシュキーが割り当てられるため、同じトークン上の複数プロバイダー（または祖先コンテナ間のプロバイダー）が `instances` や `scopedInstances` で衝突することはありません。また、`resolveAll` と `resolveMany` はシングルトンを登録元コンテナに保持したまま、継承されたスコープ付き／リクエスト単位のリソースの所有権を子コンテナに与えます。新しいモジュールで追加した新しいバリデーターは、コンシューマーを変更することなくそのまま組み込まれます。

> **`@Inject` / `resolve` ではなく `@InjectAll` / `resolveAll` を使用してください：**
> `@InjectAll(token)` と `@InjectMany(token)` は `@omnitron-dev/titan/decorators` からエクスポートされています（`@omnitron-dev/titan` のルートからはエクスポートされていません）。
> プログラムから解決する場合は `container.resolveAll(VALIDATORS)` を呼び出してください。通常の `container.resolve(VALIDATORS)` は登録された**最初のプロバイダーのみ**を解決します。マルチトークンではないトークンに対してプログラムから登録する場合は、`container.register(token, provider, { multi: true })` の第3引数に `{ multi: true }` を渡してください（または `createMultiToken<T>(name)` でトークンを作成してください）。

## なぜ重要なのか {#why-this-matters}

コンシューマー側でレジストリを管理する代替アプローチでは、コンシューマーとコントリビューターが密結合してしまいます。新しいバリデーターを追加するたびにコンシューマーの編集が必要になるためです。マルチインジェクションを使えば、コンシューマーはトークンに依存し、コントリビューターもそのトークンに依存します。両者が直接結びつくことはありません。

これは Titan におけるあらゆる拡張ポイントの中核となっています：

- **ヘルスインジケーター** — モジュールが提供し、アグリゲーターが消費します。
- **DI ミドルウェア** — モジュールが提供し、コンテナが消費します。
- **Netron RPC ミドルウェア** — モジュールが提供し、Netron が消費します。
- **ライフサイクルフェーズタスク** — モジュールが提供し、コーディネーターが消費します。
- **カスタムイベントハンドラー** — モジュールが提供し、バスが消費します。

これらすべてが内部でマルチインジェクションを使用しています。

## モジュールをまたぐマルチトークン {#cross-module-multi-tokens}

マルチトークンはモジュールをまたいで合成されます。モジュール A が2つのプロバイダーを登録し、モジュール B が1つを登録している場合、両方をインポートするコンシューマーは3つすべてを取得します：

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

この集積は `imports` の実行時合成によるものです。ルートから `ExtraValidatorsModule` を外せば、他のコードを一切変更することなく、`SignupService` はコアのバリデーターのみを参照するようになります。

## 順序 {#order}

プロバイダーはモジュールが検出される順序、つまり `imports` グラフに従って登録されます。モジュール内では `providers` に記述された順序で登録されます。結果は決定的ですがインポート順に依存するため、順序が重要な場合（ミドルウェアチェーンなど）は明示的に順序を指定してください：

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

## オプションの空配列 {#optional-empty-arrays}

`VALIDATORS` にプロバイダーが1つも登録されていない場合、`container.resolveAll(VALIDATORS)` は空配列 `[]` を返します（一方、`container.resolve(VALIDATORS)` は `DependencyNotFoundError` をスローします）。プロバイダーが0件のケースでも問題なく動作するよう、必ず `resolveAll` / `@InjectAll` を使用してください：

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## マルチ登録と単一登録の混在 {#mixing-multi-and-single}

すでに単一登録が存在するトークンに対して `multi: true` のプロバイダーを登録すると、エラーはスローされず、そのトークンの登録は元のプロバイダーと新しいプロバイダーの両方を含むマルチプロバイダーリストに変換されます。一方、`multi: true`（および `{ override: true }`）を指定せずに *2つ目* の単一プロバイダーを登録すると `DuplicateRegistrationError` がスローされます。曖昧さを避けるため、各トークンは単一またはマルチ（`createMultiToken<T>`）のどちらかに一貫して統一してください。

## 実例 — ヘルスインジケーター {#a-real-example--health-indicators}

エコシステムモジュールである `titan-health` はマルチインジェクションを使用しており、どのモジュールからでもコンシューマーを変更することなくインジケーターを追加できます：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

ルートモジュールに `PaymentsModule` を追加すると、ヘルスアグリゲーターにインジケーターが追加されます。モジュールを削除すればインジケーターも削除されます。他のコードを変更する必要はありません。

正確なトークン名と型構成は `titan-health` によって管理されていますが、上記に示したパターンは一般的なマルチインジェクションのレシピです。

## アンチパターン {#anti-patterns}

- **`multi: true` の指定忘れ。** `multi: true`（または `createMultiToken`、あるいは `container.register` での明示的な `{ multi: true }`）がない場合、`{ override: true }` を渡さない限り、2つ目の登録時に `DuplicateRegistrationError` がスローされます。
- **マルチトークンに対する `@Inject` / `container.resolve` の使用。** どちらも最初のプロバイダーのみを返します（また、空の場合 `resolve` はエラーをスローします）。必ず（`@omnitron-dev/titan/decorators` の）`@InjectAll` と `container.resolveAll` を使用してください。
- **明示的な順序指定のない順序依存の振る舞い。** `resolveAll` は呼び出しのたびに登録順に並んだ新しい配列を返します。コンシューマーが特定の順序を前提とする場合は、プロバイダー自体にその順序を持たせてください（`priority` フィールドやソート処理など）。偶然のインポート順に依存してはいけません。
