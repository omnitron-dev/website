---
sidebar_position: 2
id: "ja/titan/validation/contracts"
slug: "/ja/docs/titan/validation/contracts"
title: "コントラクト"
description: "メソッドコントラクト — 入力および出力スキーマを単一の宣言として結び付けます。"
locale: "ja"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# コントラクト {#contracts}

`Contract` は、サービス全体に対してメソッドごとの入出力スキーマ（およびオプションのメタデータ）をまとめます。`@Contract` はそれをサービス**クラス**に適用し、各メソッド名を `{ input, output, … }` にマッピングします。

## 基本的な構造 {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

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

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

各 `MethodContract` では、`input`、`output`、`errors`（`Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`）、および `http` 拡張（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）を宣言できます。コントラクトが適用されると、`ValidationMiddleware` が `input` または `output` を宣言している各メソッドをラップします（`src/validation/validation-middleware.ts`）。具体的な動作は次のとおりです。

1. **入力バリデーション。** メソッド本体が実行される前に、第 1 引数がメソッドの `input` に対してパースされます。失敗すると `ValidationError`（ステータス 422）がスローされます。
2. **出力バリデーション。** メソッド本体の実行後に、戻り値が `output` に対してパースされます。失敗すると同じ `ValidationError` がスローされます（出力バリデーションは入力と同じ `validateAsync` パスを通ります）。`stream` メソッドの場合は、yield される各アイテムが `output` に対してバリデーションされます。
3. **メタデータの公開。** デコレータはコントラクトをリフレクションメタデータ（`validation:contract`）に保存し、サービスの `netron:service` メタデータにマージします。これにより、クライアント（および Omnitron コンソール）からイントロスペクションできるようになります。

## 単なるスキーマではなくコントラクトを使う理由 {#why-contracts-not-just-schemas}

メソッドレベルの `@Validate(mc)` は 1 つのメソッドをその場でバリデーションします。クラスレベルの `@Contract` を使用すると、次の利点が加わります。

- **サービス全体で 1 つのコントラクトオブジェクト。** すべてのメソッドの `input`/`output` を単一のマップで定義し、インポートしてクライアント側でも再利用できます。
- **境界での出力バリデーション。** 「`User` を返す約束だったのに `undefined` を返してしまった」といったバグを、値がサービスから出る前に検出できます（開発環境でも本番環境でも同様に実行されます — 詳細は後述）。
- **ワイヤーフォーマットのイントロスペクション。** コントラクトはサービスのメタデータに保存されるため、Omnitron コンソールは登録された任意のサービスに対してコントラクトをレンダリングできます。
- **バージョニング。** コントラクトは、サービスのバージョンとは別に `version` を含むメタデータを保持できます。
- **ステータスごとのエラースキーマ。** `MethodContract` の `errors` マップは、メソッドが返しうる各 HTTP ステータスに Zod スキーマを結び付けます。

## バージョニング {#versioning}

コントラクトの `version` はメタデータ内に保持され、サービスのバージョンとは独立しています。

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

独立してデプロイされるリーダー（コンシューマー）とプロバイダーの間でレスポンススキーマの変更をロールアウトまたはロールバックする前に、`@omnitron-dev/titan/validation` の `checkResponseCompatibility({ current, next })`（`ResponseSamples`、`ResponseOrder`、`ResponseCompatibility`）を使用してロールアウト順序を確認します。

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

各サンプルはバリデーション前に `structuredClone` でクローンされるため、スキーマがフィクスチャを変更することはありません。自身のバージョンのサンプルを拒否するスキーマは、即座にエラーをスローします。リリースゲートで `result.rollout` と `result.rollback` を使用して、リーダーとプロバイダーのどちらを先にデプロイする必要があるか、あるいは変更が `blocked` であり複数段階の拡張が必要かどうかを確認してください。

## 定義済みコントラクトテンプレート {#predefined-contract-templates}

`Contracts` 名前空間には、あらかじめ用意されたテンプレートが含まれています。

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

完全にカスタムなコントラクトを作成するために、フルーエントな `contractBuilder()` も用意されています：`contractBuilder().method(name, mc).withMetadata({ … }).build()`。

## ステータスごとのエラースキーマ {#per-status-error-schemas}

`MethodContract` では各ステータスのエラーペイロードを宣言できます（`errors` フィールドは `Record<number, ZodSchema>` — HTTP ステータス → ペイロードスキーマです）。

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

これらのスキーマは自動インターセプターではなく、*送出するエラーに対する型付きコントラクト* です。コントラクトでバリデーションされるエラーをスローするには `ContractError.create(contract, method, status, payload)` を使用します。このメソッドはそのメソッドとステータスに対応するスキーマを参照して `payload` をパースするため、不正な形式のエラーペイロードは発生源で即座に失敗します。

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

`payload` の静的型は `ContractTypes.Errors` を通じてコントラクトから推論されるため、定義されていないステータスやスキーマに一致しないペイロードはコンパイルエラーになります。

## `@Validate` と `@Contract` の使い分け {#when-to-use-validate-vs-contract}

どちらのデコレータも**同じ `MethodContract` 構造**を扱います。`@Validate` は 1 つの `MethodContract` を受け取り、`@Contract` はそのマップを受け取ります。したがって、どちらを選ぶかは*どのバリデーション機能が使えるか*（どちらも `input`、`output`、`errors`、`stream`、`options` をサポートします）ではなく、*スキーマをどこに置くか*、および名前付きでバージョニング・イントロスペクション可能な単一のコントラクトオブジェクトが必要かどうかで決まります。

| `@Validate(mc)`（メソッド）を使う場合 …                 | `@Contract(c)`（クラス）を使う場合 …               |
| --------------------------------------------------- | ----------------------------------------------- |
| 1 つのメソッドにその場でアノテーションを付けたい            | 多くのメソッドをカバーする 1 つのコントラクトが欲しい     |
| スキーマがそのメソッド固有のローカルなものである                  | 再利用可能な単一のコントラクトオブジェクトが欲しい       |
| 名前付きやバージョン付きのコントラクトが不要である           | コントラクトが安定しておりバージョニングする価値がある      |
| コントラクトの範囲が小さい、またはアドホックである              | クライアントやコンソールで API 全体をイントロスペクションしたい  |

`@Validate` はメソッドごとのメソッドデコレータで、`@Contract` はサービス全体のクラスデコレータです。両方が指定されている場合、そのメソッドではメソッドレベルの `@Validate` が優先されます（ミドルウェアはクラスコントラクトより先に `validation:method` を確認します）。入力のみ・出力のみのケース向けには、`@Validate` をラップした便利なエイリアス `@ValidateInput(schema)` および `@ValidateOutput(schema)` もあります。

## 出力バリデーション {#output-validation}

`MethodContract` が `output` を宣言している場合、戻り値は（開発環境でも本番環境でも同様に）バリデーションされます。コストは小さいもののゼロではありません（1 オブジェクトあたり約 1µs）。コントラクトには環境ごとの組み込み切り替えフィールドはないため、プロファイリングで影響が確認された場合はご自身で制御してください（開発環境以外では `output` を省略する、あるいは `options` で制御するなど）。出力バリデーションにより、ワイヤー非互換なレスポンスとしてそのまま出荷されてしまうバグを未然に防ぐことができます。

## アンチパターン {#anti-patterns}

- **すべてのメソッドにスキーマをインライン記述する。** スキーマは（`schemas.ts` ファイルなどに）一度定義してインポートしてください。インラインスキーマはサーバーとクライアント間の乖離につながります。
- **すべてのメソッドの出力をバリデーションする。** 出力スキーマは `@Public` メソッド用にとどめてください。内部メソッドは TypeScript で型付けされているため、そこでのランタイムバリデーションはメリットのないオーバーヘッドになります。
