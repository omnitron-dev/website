---
sidebar_position: 2
id: "ja/titan/validation/contracts"
slug: "/ja/docs/titan/validation/contracts"
title: "コントラクト"
description: "メソッドコントラクト — 入力と出力のスキーマを単一の宣言として結び付けます。"
locale: "ja"
canonicalId: "titan/validation/contracts"
canonicalSha256: "e53df0dfc3e42e68"
---

# コントラクト {#contracts}

`Contract` は、サービス全体に対してメソッドごとの入力・出力スキーマ（およびオプションのメタデータ）をひとまとめにします。`@Contract` はそれをサービス**クラス**に適用し、各メソッド名をそれぞれの `{ input, output, … }` にマッピングします。

## 基本的な構造 {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="WebSocket / TCP / Unix ではデコレーターの順序に注意"}
TypeScript はクラスデコレーターを下から上へ実行し、`@Contract` は `'netron:service'` メタデータがすでに存在する場合にのみそこへマージされます。`@Contract(...)` を `@Service(...)` の**下**に配置すると、`@Service` が `'netron:service'` を `contract: undefined` で上書きしてしまいます。HTTP は `'validation:contract'` にフォールバックしますが、WebSocket、TCP、および Unix（`RemotePeer`）は `stub.definition.meta` のみを読み取るため、検証がサイレントにスキップされます。必ず `@Contract(...)` を `@Service(...)` の**上**に配置するか、`@Service({ name, version, contract })` を渡してください。
:::

各 `MethodContract` では、`input`、`output`、`errors`（`Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`）、および `http` 拡張（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）を宣言できます。`v0.4.48` におけるランタイムでの強制は、以下の 2 つのレイヤーに分かれています。

1. **Netron RPC による自動入力検証（`validateMethodInput`）。** 受信するすべての HTTP、WebSocket、TCP、および Unix の RPC 呼び出しにおいて、Netron はハンドラーを呼び出す前に第 1 引数をメソッドの `input` スキーマに対してパースします。失敗すると、`ErrorCode.INVALID_ARGUMENT` を持つ `TitanError`（ステータス `400`、`details.fields` は `NODE_ENV === 'development'` の場合のみ含まれます）をスローします。Netron は `output` や `stream` の検証を自動的には実行**しません**。
2. **`ValidationMiddleware` による完全な強制（`applyToInstance` / `wrapService`）。** `@omnitron-dev/titan/validation` の `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（または `wrapService(instance, UsersContract)`）でサービスインスタンスをラップすると、`input`、`output`、および `stream` チャンクの検証が強制されます（また `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` はメソッドレベルの `@Validate` デコレーターを強制します）。検証に失敗すると `ValidationError`（ステータス `422`）がスローされます。
3. **サーバーサイドのメタデータ公開。** `@Contract` はコントラクトを `validation:contract` に保存し、サーバーサイドのディスパッチと HTTP OpenAPI 生成のために `netron:service` へマージします。Zod スキーマは msgpack でシリアライズできないため、`publicServiceMetadata` はバイナリの Netron ワイヤー上でサービス定義を送信する前に明示的に `contract` を取り除きます。

## スキーマだけでなくコントラクトを使う理由 {#why-contracts-not-just-schemas}

メソッドレベルの `@Validate(mc)` は、1 つのメソッドに対してその場で `ValidationMiddleware` 用のメタデータを記録します。クラスレベルの `@Contract` はこれに加えて以下を提供します。

- **Netron RPC による自動入力検証。** インスタンスを手動でラップすることなく、HTTP、WebSocket、TCP、および Unix のディスパッチに直接組み込まれます。
- **サービス全体に対する 1 つのコントラクトオブジェクト。** すべてのメソッドの `input`/`output` を単一のマップに定義し、インポートしてクライアント側でも再利用できます。
- **`ValidationMiddleware` によるオプションの出力検証。** `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（または `wrapService(instance, contract)`）でラップすると、「`User` を返す約束だったのに `undefined` を返してしまった」といったバグを値がサービスから出る前に捕捉できます。
- **サーバーサイドの OpenAPI およびイントロスペクションメタデータ。** サーバーサイドのサービス定義に保存されます（Zod スキーマは msgpack でシリアライズできないため、バイナリの Netron ワイヤー定義からは取り除かれます）。
- **バージョニング。** コントラクトはサービスバージョンとは別に、`version` を含むメタデータを保持します。
- **ステータスごとのエラースキーマ。** `MethodContract` の `errors` マップにより、メソッドが返し得る各 HTTP ステータスに Zod スキーマを紐付けられます。

## バージョニング {#versioning}

コントラクトの `version` はサービスのバージョンとは独立して、コントラクト自身のメタデータ内に保持されます。

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## レスポンスのロールアウト互換性（`checkResponseCompatibility`） {#response-rollout-compatibility}

独立してデプロイされるリーダー（読み取り側）とプロバイダー（提供側）の間でレスポンススキーマの変更をロールアウトまたはロールバックする前に、`@omnitron-dev/titan/validation` の `checkResponseCompatibility({ current, next })`（`ResponseSamples`、`ResponseOrder`、`ResponseCompatibility`）を使用してロールアウト順序を確認してください。

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

各サンプルは検証前に `structuredClone` によってクローンされるため、スキーマがフィクスチャを変更することはありません。自身のバージョンのサンプルを拒否するスキーマは即座にエラーをスローします。リリースゲートで `result.rollout` と `result.rollback` を使用し、リーダーとプロバイダーのどちらを先にデプロイする必要があるか、あるいは変更が `blocked` であり複数ステップの拡張が必要かどうかを確認してください。

## 定義済みコントラクトテンプレート {#predefined-contract-templates}

`Contracts` 名前空間には、すぐに使えるテンプレートが用意されています。

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

完全にカスタムなコントラクトを作成するためのフルーエントな `contractBuilder()` も用意されています：`contractBuilder().method(name, mc).withMetadata({ … }).build()`。

## ステータスごとのエラースキーマ {#per-status-error-schemas}

`MethodContract` では、各ステータスに対するエラーペイロードを宣言できます（`errors` フィールドは `Record<number, ZodSchema>`、つまり HTTP ステータス → ペイロードスキーマです）。

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

これらのスキーマは自動インターセプターではなく、*送出するエラーに対する型付きコントラクト*です。コントラクトで検証されたエラーをスローするには `ContractError.create(contract, method, status, payload)` を使用します。これにより該当メソッドとステータスのスキーマが参照され、`payload` がそのスキーマに対してパースされるため、不正な形式のエラーペイロードは発生源で即座に失敗（fail-fast）します。

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

`payload` の静的型は `ContractTypes.Errors` を通じてコントラクトから推論されるため、リストにないステータスやスキーマに一致しないペイロードはコンパイルエラーになります。

## `@Validate` と `@Contract` の使い分け {#when-to-use-validate-vs-contract}

どちらのデコレーターも**同じ `MethodContract` 構造**を持ちます。`@Validate` は 1 つの `MethodContract` を受け取り、`@Contract` はそれらのマップを受け取ります。ただし `v0.4.48` では、Netron RPC ディスパッチによって自動的に強制されるのはクラスレベルの **`@Contract`**（しかも `input` のみ）だけです。メソッドレベルの **`@Validate`**、`@ValidateInput`、`@ValidateOutput`、および `output`/`stream` のチェックには、`new ValidationMiddleware(new ValidationEngine())`（`applyToInstance` / `wrapService` / `wrapMethod`）によるラップが必要です。

| `@Validate(mc)`（メソッド）を使う場合…           | `@Contract(c)`（クラス）を使う場合…         |
| --------------------------------------------------- | ----------------------------------------------- |
| `ValidationMiddleware` でサービスをラップしている   | Netron RPC による自動入力検証を利用したい       |
| 1 つのメソッドにその場でアノテーションを付けたい    | 多数のメソッドを 1 つのコントラクトで網羅したい |
| スキーマがそのメソッド固有のローカルなものである    | 再利用可能でバージョニングされた単一のコントラクトが欲しい |
| `output` や `stream` の検証も必要である             | サーバーサイドの HTTP OpenAPI メタデータを利用したい |

`@Validate` はメソッド単位のメソッドデコレーターであり、`@Contract` はサービス全体のクラスデコレーターです。`ValidationMiddleware` が実行される際に両方が存在する場合、そのメソッドについてはメソッドレベルの `@Validate` が優先されます（ミドルウェアはクラスコントラクトより先に `validation:method` を確認します）。入力のみ／出力のみの場合向けに `@Validate` をラップする便利なエイリアス `@ValidateInput(schema)` と `@ValidateOutput(schema)` も用意されています。

## 出力検証 {#output-validation}

`MethodContract` が `output` を宣言しており、**かつ**サービスが `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（または `wrapService(instance, contract)`）でラップされている場合、戻り値が検証されます（開発環境・本番環境を問わず実行されます。Netron RPC ディスパッチ自体は `input` のみを検証します）。コストは小さいもののゼロではありません（オブジェクトあたり約 1µs）。コントラクトには環境ごとの組み込み切り替えフィールドがないため、プロファイリングで影響が判明した場合は自身で制御してください（例：開発環境以外では `output` を省略する、あるいは `options` 経由で制御する）。出力検証により、ワイヤー互換性のないレスポンスとしてそのまま出荷されてしまうバグを防ぐことができます。

## アンチパターン {#anti-patterns}

- **メソッドごとにスキーマをインライン記述すること。** スキーマは（`schemas.ts` ファイルなどに）一度だけ定義してインポートしてください。インラインスキーマはサーバーとクライアント間の乖離につながります。
- **すべてのメソッドの出力を検証すること。** 出力スキーマは `@Public` メソッド用にとっておいてください。内部メソッドは TypeScript によって型付けされているため、そこでのランタイム検証はメリットのないオーバーヘッドになります。
