---
sidebar_position: 1
id: "ja/titan/validation/overview"
slug: "/ja/docs/titan/validation/overview"
title: "バリデーション"
description: "サービス境界におけるスキーマ駆動の入力バリデーション。"
locale: "ja"
canonicalId: "titan/validation/overview"
canonicalSha256: "1b2435235b6d89b9"
---

# バリデーション {#validation}

サービスの役割は、受け取った入力を信頼できる状態で処理することです。そのためには、入力が本来どのような*形状（シェイプ）*であるべきかをフレームワークが把握している必要があります。Titan のバリデーションシステムでは、サービス境界で Zod スキーマを使用します。宣言的かつ高速で、型安全です。

## Titan が検証する対象 {#what-titan-validates}

デフォルトでは、**明示的に指定したものだけ**を検証します。Titan はすべてのパラメーターを自動検証しません。そうしてしまうと、型システムによってすでに保証されている場合であっても、すべてのメソッドにスキーマを用意しなければならなくなるためです。

バリデーションが効果を発揮する境界は次のとおりです。

| 境界 | 検証の要否 |
| -------------------------------------------------------- | -------- |
| Netron クライアントから呼び出される `@Public` メソッド | 必須 |
| 同一プロセス内の別の `@Service` から呼び出される内部メソッド | 任意 |
| クラス内のプライベートヘルパー | 不要 |
| コンストラクターパラメーター | 不要 |

基本的な原則は、*信頼境界（トラストバウンダリ）*で検証することです。`@Public` メソッドは典型的な信頼境界であり、ネットワーク越しに届くデータはスキーマに対してパースされるまで信頼できないものとして扱われます。

## 最小限の例 {#the-minimal-example}

Netron RPC の自動ディスパッチでは、`@Service(...)` の**上**に配置した**クラスレベルの `@Contract(...)` で宣言された `input` スキーマ**（または `@Service({ name, version, contract })` として渡されたスキーマ）が検証されます。

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Netron RPC 呼び出しで自動 `@Contract` 入力バリデーションが失敗した場合、メソッド本体は実行されず、Netron はコード `INVALID_ARGUMENT`（`400`）を持つ `TitanError` をスローします（スキーマ情報の漏洩を防ぐため、フィールドの詳細は `NODE_ENV === 'development'` の場合にのみ含まれます）。

### メソッドレベルの `@Validate` と `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

メソッドデコレーター `@Validate({ input?, output?, options? })`、`@ValidateInput(schema, options?)`、および `@ValidateOutput(schema, options?)` はメソッドにバリデーションメタデータを記録しますが、**`v0.4.48` では Netron RPC ディスパッチが `ValidationMiddleware` を自動的に呼び出すことはありません**。`@Validate`、`@ValidateInput`、`@ValidateOutput`、またはコントラクトの `output` / `stream` バリデーション（ステータス `422` の `ValidationError` をスロー）を適用するには、`@omnitron-dev/titan/validation` から `new ValidationMiddleware(new ValidationEngine())` を構築し、`applyToInstance(instance)` / `wrapService(instance, contract)`（`@Validate` のみを使用するメソッドの場合は `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`）を呼び出してください。

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## バリデーションの実行フロー {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Netron RPC の自動ディスパッチでは、次の順序で処理されます。

1. トランスポートがバイト列を受信します。
2. msgpack が呼び出しの引数リストへとデコードします。
3. Netron がメソッドに対するクラスレベルの `@Contract` エントリー（`validateMethodInput`）を参照し、第 1 引数を `contract.input` に照らしてパースします。
4. 成功時：パースされた値がメソッド本体に渡されます。
5. 失敗時：Netron が `TitanError`（`ErrorCode.INVALID_ARGUMENT` / `400`）をスローします。メソッド本体は実行されません。

`@Validate` デコレーター、`output` スキーマ、または `stream` チャンクのバリデーションも実行したい場合は、`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（または `wrapService(instance, contract)` / `wrapMethod(...)`）でサービスをラップします。このラッパーはメソッド本体の前後で検証を行い、`ValidationError`（`422`）をスローします。`ValidationEngine` は初回使用後、コンパイル済みバリデーターを無条件でキャッシュします。

## 表現できるスキーマ {#what-you-can-express}

Zod により、以下のような多彩な表現が可能です。

- プリミティブ型（`string`、`number`、`boolean`、`date`）
- 複合型（`object`、`array`、`tuple`、`union`、`intersection`）
- リファインメント（`min`、`max`、`regex`、`email`、カスタム述語）
- 変換（`trim`、`toLowerCase`、カスタムマップ）
- 判別可能なユニオン（`z.discriminatedUnion`）
- 再帰スキーマ（`z.lazy`）
- ブランド型（`.brand<'UserId'>`）

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

メソッド本体が受け取る型は、TypeScript の型 `z.infer<typeof OrderSchema>` になります。

## バリデーション結果のオプション {#validation-result-options}

動作はコントラクトの `options`（`ValidationOptions`）で制御します。未知のキーの扱いは `mode` フィールドによって決まります。

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

その他の有効な `ValidationOptions` フィールドには、`abortEarly`、`coerce`、`errorFormat`（`'simple' | 'detailed'`）があります。`v0.4.48` では、`cacheValidators`、`lazyCompilation`、および呼び出し単位の `errorMap` は型定義上に存在するものの実行時には何もしません（no-op）。コンパイル済みバリデーターは無条件にキャッシュされ、カスタムエラーマップは `z.setErrorMap(...)` を使ってグローバルに登録する必要があります。未知のキーに対する正確なデフォルト動作はスキーマに依存します（通常の `z.object` は `.strict()` や `.passthrough()` を適用しない限り未知のキーを除去します）。本番環境の API では明示的に指定してください。

## 関連ドキュメント {#read-on}

| ページ | 読むべきタイミング |
| ------------------------------------------------- | ---------------------------------------------- |
| [コントラクト](./contracts.md) | メソッド単位の入力・出力スキーマをコントラクトとして定義したいとき |
| [エラーハンドリング](./error-handling.md) | バリデーション失敗時にクライアントが受け取る内容を確認したいとき |
