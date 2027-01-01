---
sidebar_position: 5
id: "ja/titan/di/multi-injection"
slug: "/ja/docs/titan/di/multi-injection"
title: "マルチインジェクション"
description: "1つのトークンに複数のプロバイダー — プラグイン、バリデーター、ミドルウェアチェーンのための標準パターンです。"
locale: "ja"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# マルチインジェクション {#multi-injection}

マルチインジェクションとは、1つのトークンに対して複数のプロバイダーを登録する仕組みです。このトークンを解決すると、登録されたすべてのプロバイダーの配列が返されます。これは、Titan におけるあらゆるプラグインやレジストリパターンの基盤となります。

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

（ランタイムでは `defineExisting` / `@Module` を通じて `useExisting` も受け入れられますが、`ProviderWithToken` ではエイリアスプロパティを `useToken` として型定義しています。）

コンシューマー側では、`@omnitron-dev/titan/decorators` からインポートした `@InjectAll`（または `@InjectMany`）を使用して配列をインジェクトします。最初のプロバイダーのみを解決する `@Inject` は使用**しないでください**。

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

この配列には、`VALIDATORS` に対して登録されたすべてのプロバイダーが登録順に含まれます。非トランジェントなマルチプロバイダー登録にはプライベートな `Symbol` キャッシュキーが割り当てられるため、同じトークン上の複数プロバイダー（または祖先コンテナをまたぐプロバイダー）が `instances` や `scopedInstances` で衝突することはありません。`resolveAll` および `resolveMany` は、シングルトンを登録元コンテナに保持したまま、継承されたスコープ付きリソースやリクエストリソースの所有権を子コンテナに与えます。新しいモジュールでバリデーターを追加しても、コンシューマーを変更せずにそのまま組み込まれます。

> **`@Inject` / `resolve` ではなく、`@InjectAll` / `resolveAll` を使用してください:**
> `@InjectAll(token)` と `@InjectMany(token)` は `@omnitron-dev/titan/decorators` からエクスポートされています（`@omnitron-dev/titan` のルートからはエクスポートされていません）。
> プログラムから解決する場合は、`container.resolveAll(VALIDATORS)` を呼び出してください。通常の `container.resolve(VALIDATORS)` は、**最初に**登録されたプロバイダー**のみ**を解決します。非マルチトークンに対してプログラムから登録する場合は、`container.register(token, provider, { multi: true })` の第3引数に `{ multi: true }` を渡します（または `createMultiToken<T>(name)` でトークンを作成します）。

## なぜこれが重要なのか {#why-this-matters}

代替案としてコンシューマー自身がレジストリを管理する方法もありますが、その場合はコンシューマーとコントリビューターが密結合してしまいます。新しいバリデーターを追加するたびに、コンシューマーを編集しなければなりません。マルチインジェクションを使用すれば、コンシューマーはトークンに依存し、コントリビューターもトークンに依存するため、両者が直接結びつくことはありません。

これは、Titan におけるすべての拡張ポイントの中核を成しています。

- **ヘルスインジケーター** — モジュールが提供し、アグリゲーターが消費します。
- **DI ミドルウェア** — モジュールが提供し、コンテナが消費します。
- **Netron RPC ミドルウェア** — モジュールが提供し、Netron が消費します。
- **ライフサイクルフェーズタスク** — モジュールが提供し、コーディネーターが消費します。
- **カスタムイベントハンドラー** — モジュールが提供し、バスが消費します。

これらはすべて、内部でマルチインジェクションを使用しています。

## モジュールをまたぐマルチトークン {#cross-module-multi-tokens}

マルチトークンはモジュールをまたいで合成されます。モジュール A が2つのプロバイダーを登録し、モジュール B が1つ登録している場合、その両方をインポートするコンシューマーは3つすべてを受け取ります。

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

この蓄積は `imports` のランタイム合成によって行われます。ルートから `ExtraValidatorsModule` を外せば、他のコードを一切変更することなく、`SignupService` にはコアのバリデーターのみが渡されるようになります。

## 順序 {#order}

プロバイダーは、モジュールが探索された順序（`imports` グラフに従う順序）で登録されます。モジュール内では、`providers` の記述順に従って登録されます。結果は決定的ですがインポート順に依存するため、順序が重要な場合（ミドルウェアチェーンなど）は明示的に順序を制御してください。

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

`VALIDATORS` に対してプロバイダーが1つも登録されていない場合、`container.resolveAll(VALIDATORS)` は空配列 `[]` を返します（一方、`container.resolve(VALIDATORS)` は `DependencyNotFoundError` をスローします）。コントリビューターが存在しないケースでも問題なく動作するよう、常に `resolveAll` / `@InjectAll` を使用してください。

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## マルチとシングルの混在 {#mixing-multi-and-single}

すでにシングル登録が存在するトークンに対して `multi: true` のプロバイダーを登録すると、そのトークンの登録は元のプロバイダーと新しいプロバイダーの両方を含むマルチプロバイダーリストに変換されます（エラーはスローされません）。一方、`multi: true`（および `{ override: true }`）を指定せずに *2つ目* のシングルプロバイダーを登録すると、`DuplicateRegistrationError` がスローされます。曖昧さを避けるため、各トークンは一貫してシングルまたはマルチ（`createMultiToken<T>`）のどちらかに統一してください。

## 実例 — ヘルスインジケーター {#a-real-example--health-indicators}

`titan-health` エコシステムモジュールではマルチインジェクションを使用しており、コンシューマーを変更することなく任意のモジュールからインジケーターを提供できます。

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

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

ルートモジュールに `PaymentsModule` を追加すると、そのインジケーターがヘルスアグリゲーターに追加されます。モジュールを削除すれば、インジケーターも削除されます。他のコード変更は一切不要です。

正確なトークン名と構造は `titan-health` によって定義されていますが、上記に示したパターンがマルチインジェクションの一般的なレシピです。

## アンチパターン {#anti-patterns}

- **`multi: true` の指定忘れ。** `multi: true`（または `createMultiToken` と `container.register` での明示的な `{ multi: true }`）を指定しない場合、`{ override: true }` を渡さない限り、2つ目の登録で `DuplicateRegistrationError` がスローされます。
- **マルチトークンに対する `@Inject` / `container.resolve` の使用。** どちらも最初のプロバイダーのみを返します（また、空の場合 `resolve` はエラーをスローします）。必ず `@InjectAll`（`@omnitron-dev/titan/decorators` からインポート）および `container.resolveAll` を使用してください。
- **明示的な順序付けのない順序依存の振る舞い。** `resolveAll` は呼び出しごとに登録順で新しい配列を返します。コンシューマーが特定の順序を前提とする場合は、インポート順の偶然に頼るのではなく、プロバイダー自身にその順序（`priority` フィールドやソート処理など）を持たせてください。
