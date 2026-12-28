---
sidebar_position: 5
id: "ja/titan/di/multi-injection"
slug: "/ja/docs/titan/di/multi-injection"
title: "マルチインジェクション"
description: "1つのトークンに複数のプロバイダー — プラグイン、バリデーター、ミドルウェアチェーンのための標準パターンです。"
locale: "ja"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# マルチインジェクション {#multi-injection}

マルチインジェクションは、1つのトークンに対して複数のプロバイダーを登録する仕組みです。トークンを解決すると、それらすべての配列が返されます。これは Titan におけるあらゆるプラグインやレジストリパターンの基盤となります。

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

（`useExisting` も実行時には `defineExisting` / `@Module` を通じて受け入れられますが、`ProviderWithToken` ではエイリアスプロパティを `useToken` として型定義しています。）

コンシューマーは `@omnitron-dev/titan/decorators` の `@InjectAll`（または `@InjectMany`）を使用して配列をインジェクトします。最初のプロバイダーのみを解決する `@Inject` は**使用しません**。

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

この配列には、`VALIDATORS` に対して登録されたすべてのプロバイダーが登録順に含まれます。新しいモジュールに新しいバリデーターを追加しても、コンシューマーを変更することなく組み込まれます。

> **`@Inject` / `resolve` ではなく `@InjectAll` / `resolveAll` を使用してください:**
> `@InjectAll(token)` と `@InjectMany(token)` は `@omnitron-dev/titan/decorators` からエクスポートされています（`@omnitron-dev/titan` のルートではありません）。
> プログラムから解決する場合は `container.resolveAll(VALIDATORS)` を呼び出してください。通常の `container.resolve(VALIDATORS)` は**最初に登録されたプロバイダーのみ**を解決します。非マルチトークンにプログラムから登録する場合は、`container.register(token, provider, { multi: true })` の第3引数に `{ multi: true }` を渡します（または `createMultiToken<T>(name)` でトークンを作成します）。

## これが重要である理由 {#why-this-matters}

代替案としてコンシューマー自身がレジストリを管理する方法がありますが、それではコンシューマーとコントリビューターが密結合になり、新しいバリデーターを追加するたびにコンシューマーを編集しなければなりません。マルチインジェクションを使えば、コンシューマーはトークンに依存し、コントリビューターもトークンに依存するため、両者が直接結びつくことはありません。

これは Titan におけるあらゆる拡張ポイントの中核をなしています。

- **ヘルスインジケーター** — モジュールが提供し、アグリゲーターが消費します。
- **DI ミドルウェア** — モジュールが提供し、コンテナが消費します。
- **Netron RPC ミドルウェア** — モジュールが提供し、Netron が消費します。
- **ライフサイクルフェーズタスク** — モジュールが提供し、コーディネーターが消費します。
- **カスタムイベントハンドラー** — モジュールが提供し、バスが消費します。

これらはすべて内部でマルチインジェクションを使用しています。

## モジュールをまたぐマルチトークン {#cross-module-multi-tokens}

マルチトークンはモジュールをまたいで合成されます。モジュール A が2つのプロバイダーを登録し、モジュール B が1つを登録している場合、両方をインポートするコンシューマーは3つすべてを受け取ります。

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

この蓄積は `imports` の実行時における合成結果です。ルートから `ExtraValidatorsModule` を外せば、`SignupService` はコアのバリデーターのみを参照するようになり、他のコード変更は一切不要です。

## 順序 {#order}

プロバイダーはモジュールが検出された順序、つまり `imports` グラフに従って登録されます。同じモジュール内では、`providers` に記述された順序で登録されます。結果は決定的ですがインポート順に依存するため、順序が重要な場合（ミドルウェアチェーンなど）は明示的に順序を指定してください。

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

`VALIDATORS` に対してプロバイダーが1つも登録されていない場合、`container.resolveAll(VALIDATORS)` は空配列 `[]` を返します（一方、`container.resolve(VALIDATORS)` は `DependencyNotFoundError` をスローします）。コントリビューターがゼロのケースでも問題なく動作するよう、常に `resolveAll` / `@InjectAll` を使用してください。

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## マルチ登録とシングル登録の混在 {#mixing-multi-and-single}

すでにシングル登録が存在するトークンに対して `multi: true` のプロバイダーを登録すると、そのトークンの登録は元のプロバイダーと新しいプロバイダーの両方を含むマルチプロバイダーリストに変換されます（エラーはスローされません）。一方、`multi: true`（および `{ override: true }`）を指定せずに2つ目のシングルプロバイダーを登録すると、`DuplicateRegistrationError` がスローされます。曖昧さを避けるため、各トークンは一貫してシングルまたはマルチ（`createMultiToken<T>`）のどちらかに統一してください。

## 実例 — ヘルスインジケーター {#a-real-example--health-indicators}

`titan-health` エコシステムモジュールではマルチインジェクションを使用しているため、どのモジュールからでもコンシューマーを変更せずにインジケーターを提供できます。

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

ルートモジュールに `PaymentsModule` を追加すると、ヘルスアグリゲーターにそのインジケーターが追加されます。モジュールを削除すれば、インジケーターも削除されます。他のコードを変更する必要はありません。

正確なトークン名と形状は `titan-health` が定義していますが、上記のパターンは汎用的なマルチインジェクションのレシピです。

## アンチパターン {#anti-patterns}

- **`multi: true` の付け忘れ。** `multi: true`（または `createMultiToken` に対して `container.register` で明示的に `{ multi: true }` を渡すこと）を省略すると、`{ override: true }` を渡さない限り、2つ目の登録時に `DuplicateRegistrationError` がスローされます。
- **マルチトークンに対する `@Inject` / `container.resolve` の使用。** どちらも最初のプロバイダーしか返しません（また、空の場合 `resolve` はエラーをスローします）。必ず（`@omnitron-dev/titan/decorators` の）`@InjectAll` と `container.resolveAll` を使用してください。
- **明示的な順序指定のない順序依存の振る舞い。** `resolveAll` は呼び出しごとに登録順で新しい配列を返します。コンシューマーが特定の順序を前提とする場合は、インポート順の偶然に頼らず、プロバイダー自身に順序情報（`priority` フィールドやソート処理など）を持たせてください。
