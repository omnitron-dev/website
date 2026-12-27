---
sidebar_position: 5
id: "ja/titan/di/multi-injection"
slug: "/ja/docs/titan/di/multi-injection"
title: "マルチインジェクション"
description: "1つのトークンに複数のプロバイダーを登録する、プラグイン・バリデーター・ミドルウェアチェーンの標準パターンです。"
locale: "ja"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# マルチインジェクション {#multi-injection}

マルチインジェクションとは、1つのトークンに対して複数のプロバイダーを紐づける仕組みです。そのトークンを解決すると、登録されたすべてのプロバイダーの配列が返されます。これは Titan におけるあらゆるプラグインパターンやレジストリパターンの基盤となっています。

## 基本パターン {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

コンシューマー側では配列としてインジェクトします。

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

この配列には、`VALIDATORS` に対して登録されたすべてのプロバイダーが登録順に含まれます。新しいモジュールに新しいバリデーターを追加しても、コンシューマー側を変更することなくそのまま組み込まれます。

> Titan には、トークンにバインドされた*すべて*のプロバイダーを明示的に配列として解決する専用の `@InjectAll(token)` デコレーター（`@omnitron-dev/titan`）も用意されています。インジェクション箇所で意図を曖昧さなく示したい場合にご利用ください。

## このパターンが重要な理由 {#why-this-matters}

代替案としてコンシューマー自身がレジストリを管理する方法もありますが、その場合はコンシューマーとコントリビューターが密結合になり、新しいバリデーターを追加するたびにコンシューマーの編集が必要になります。マルチインジェクションを使えば、コンシューマーはトークンに依存し、コントリビューターもそのトークンに依存するだけになるため、両者が直接関わり合うことはありません。

これは Titan におけるあらゆる拡張ポイントの中核を成しています。

- **ヘルスインジケーター** — モジュールが登録し、アグリゲーターが利用します。
- **DI ミドルウェア** — モジュールが登録し、コンテナーが利用します。
- **Netron RPC ミドルウェア** — モジュールが登録し、Netron が利用します。
- **ライフサイクルフェーズタスク** — モジュールが登録し、コーディネーターが利用します。
- **カスタムイベントハンドラー** — モジュールが登録し、バスが利用します。

これらはすべて、内部的にマルチインジェクションを使用しています。

## モジュールをまたぐマルチトークン {#cross-module-multi-tokens}

マルチトークンはモジュールをまたいで合成されます。モジュール A が2つのプロバイダーを登録し、モジュール B が1つを登録している場合、両方をインポートしたコンシューマーは3つすべてを受け取ります。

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

プロバイダーの集約は、`imports` の実行時の合成結果になります。ルートから `ExtraValidatorsModule` を外せば、`SignupService` が受け取るのはコアのバリデーターのみとなり、他のコードを変更する必要はありません。

## 登録順序 {#order}

プロバイダーはモジュールが検出された順序（つまり `imports` グラフの順）で登録されます。同一モジュール内では、`providers` に記述された順に登録されます。結果は決定論的ですがインポート順に依存するため、ミドルウェアチェーンのように順序が重要な場合は、次のように明示的に順序を指定してください。

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## オプショナルな空配列 {#optional-empty-arrays}

プロバイダーが1つも登録されていない場合でも、マルチトークンを解決すると `undefined` になったり例外が投げられたりせず、空の配列が返されます。そのため、コンシューマー側では登録がないケースも自然に処理するコードを書けます。

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## マルチ登録とシングル登録の混在 {#mixing-multi-and-single}

トークンはマルチまたはシングルのどちらか一方として扱われます。同じトークンに対して、`multi: true` なしのプロバイダーと `multi: true` ありのプロバイダーを混在させて登録することはできません。登録時にフレームワークが例外を送出します。

「最初に登録された1つを使う」パターンが必要な場合は、通常のシングルトークンと `useExisting` を使って選択した実装へのエイリアスを作成してください。「すべてを使う」パターンが必要な場合はマルチを使用します。

## 実例 — ヘルスインジケーター {#a-real-example--health-indicators}

エコシステムモジュールの `titan-health` はマルチインジェクションを利用しており、どのモジュールからでもコンシューマー側を変更することなくインジケーターを追加できるようになっています。

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

ルートモジュールに `PaymentsModule` を追加すると、そのインジケーターがヘルスアグリゲーターに追加されます。モジュールを削除すればインジケーターも削除されます。他のコードを変更する必要はありません。

実際のトークン名や構造は `titan-health` が管理していますが、上記のパターンはマルチインジェクションの一般的な実装例です。

## アンチパターン {#anti-patterns}

- **`multi: true` の指定忘れ。** 指定を忘れると、2つ目の登録が1つ目を上書きしてしまいます。配列にプロバイダーが1つしか含まれない場合はこれが原因です。
- **解決された配列への破壊的変更。** コンテナーは防御的コピーを行いません。配列を変更すると、キャッシュされた解決結果自体が書き換わります。解決された配列は読み取り専用として扱ってください。
- **明示的な順序付けのない順序依存の実装。** コンシューマーが特定の順序を前提とする場合は、プロバイダー自身に順序情報を持たせてください（`priority` フィールドやソート処理など）。偶然のインポート順に依存してはいけません。
