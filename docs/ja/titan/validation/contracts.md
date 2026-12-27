---
sidebar_position: 2
id: "ja/titan/validation/contracts"
slug: "/ja/docs/titan/validation/contracts"
title: "コントラクト"
description: "メソッドコントラクト — 入力と出力のスキーマを単一の宣言としてバインドします。"
locale: "ja"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# コントラクト {#contracts}

`Contract` は、サービス全体のメソッドごとの入出力スキーマ（およびオプションのメタデータ）をひとまとめにします。`@Contract` はそれをサービス**クラス**に適用し、各メソッド名を `{ input, output, … }` にマッピングします。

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

各 `MethodContract` では、`input`、`output`、`errors`（`Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`）、および `http` 拡張（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）を宣言できます。
コントラクトが適用されると、`ValidationMiddleware` は `input` または `output` を宣言している各メソッドをラップします（`src/validation/validation-middleware.ts`）：

1. **入力バリデーション。** メソッド本体が実行される前に、第 1 引数がメソッドの `input` に対してパースされます。失敗すると `ValidationError`（ステータス 422）がスローされます。
2. **出力バリデーション。** メソッド本体の実行後、戻り値が `output` に対してパースされます。失敗すると同じ `ValidationError` がスローされます — 出力バリデーションは入力と同一の `validateAsync` パスを通って実行されます。`stream` メソッドの場合は、yield される各項目が `output` に対してバリデーションされます。
3. **メタデータの公開。** デコレーターはコントラクトをリフレクションメタデータ（`validation:contract`）に格納し、サービスの `netron:service` メタデータにマージします。これにより、クライアント（および Omnitron コンソール）がコントラクトをイントロスペクションできるようになります。

## 単なるスキーマではなくコントラクトを使う理由 {#why-contracts-not-just-schemas}

メソッドレベルの `@Validate(mc)` は 1 つのメソッドをその場でバリデーションします。クラスレベルの `@Contract` ではさらに以下の利点が得られます：

- **サービス全体で 1 つのコントラクトオブジェクト。** すべてのメソッドの `input`/`output` を単一のマップで定義し、インポートしてクライアント側でも再利用できます。
- **境界での出力バリデーション。** 「`User` を返すはずが `undefined` を返してしまった」といったバグを、値がサービスから外に出る前に捕捉できます（開発環境・本番環境の両方で実行されます — 下記参照）。
- **ワイヤーフォーマットのイントロスペクション。** コントラクトがサービスのメタデータに格納されるため、Omnitron コンソールで登録済みサービスのコントラクトを描画できます。
- **バージョニング。** コントラクトはサービスバージョンとは別に、`version` を含むメタデータを保持します。
- **ステータスごとのエラースキーマ。** `MethodContract` の `errors` マップにより、メソッドが返しうる各 HTTP ステータスに Zod スキーマをバインドできます。

## バージョニング {#versioning}

コントラクトの `version` はメタデータ内に保持され、サービスのバージョンとは独立しています：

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

## 定義済みコントラクトテンプレート {#predefined-contract-templates}

`Contracts` 名前空間には、すぐ使える定義済みパターンが用意されています：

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

完全にカスタムなコントラクトを作成するための流暢な（fluent）`contractBuilder()` もあります：
`contractBuilder().method(name, mc).withMetadata({ … }).build()`。

## ステータスごとのエラースキーマ {#per-status-error-schemas}

`MethodContract` では、各ステータスに対するエラーペイロードを宣言できます（`errors` フィールドは `Record<number, ZodSchema>` — HTTP ステータス → ペイロードスキーマ）：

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

これらのスキーマは、自動インターセプターではなく、*送出するエラーのための型付きコントラクト*です。コントラクトでバリデーションされるエラーをスローするには `ContractError.create(contract, method, status, payload)` を使用します — 指定されたメソッドとステータスに対応するスキーマを検索し、それに対して `payload` をパースするため、不正な形式のエラーペイロードが発生元で即座に失敗（fail fast）します：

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

`payload` の静的型は `ContractTypes.Errors` を通じてコントラクトから推論されるため、リストにないステータスやスキーマに一致しないペイロードはコンパイル時エラーになります。

## `@Validate` と `@Contract` の使い分け {#when-to-use-validate-vs-contract}

どちらのデコレーターも**同じ `MethodContract` の構造**を持ちます — `@Validate` は 1 つの `MethodContract` を受け取り、`@Contract` はそのマップを受け取ります。そのため、選択の基準は*どのバリデーション機能*が使えるかではなく（どちらも `input`、`output`、`errors`、`stream`、`options` をサポートします）、*スキーマをどこに置くか*、および名前付きでバージョン管理やイントロスペクションが可能な単一のコントラクトオブジェクトが必要かどうかです。

| `@Validate(mc)`（メソッド）を使う場合 …           | `@Contract(c)`（クラス）を使う場合 …             |
| --------------------------------------------------- | ----------------------------------------------- |
| 1 つのメソッドにその場でアノテーションを付けたい    | 多数のメソッドをカバーする 1 つのコントラクトにしたい |
| スキーマがそのメソッドにローカルである              | 再利用可能な単一のコントラクトオブジェクトにしたい |
| 名前付き・バージョン管理されたコントラクトが不要    | コントラクトが安定しており、バージョン管理する価値がある |
| コントラクトの対象範囲が小さい・一時的である        | クライアントやコンソールで API 全体をイントロスペクションしたい |

`@Validate` はメソッド単位のメソッドデコレーターであり、`@Contract` はサービス全体のクラスデコレーターです。両方が指定された場合、そのメソッドに対してはメソッドレベルの `@Validate` が優先されます（ミドルウェアはクラスコントラクトより先に `validation:method` をチェックします）。入力のみ・出力のみのケース向けに、`@Validate` をラップした便利なエイリアス `@ValidateInput(schema)` と `@ValidateOutput(schema)` も用意されています。

## 出力バリデーション {#output-validation}

`MethodContract` で `output` が宣言されている場合、戻り値が（開発環境・本番環境を問わず）バリデーションされます。コストは小さいもののゼロではありません（オブジェクトあたり約 1µs）。コントラクトには環境ごとの組み込み切り替えフィールドはありません。プロファイリングの結果、影響が大きいと判明した場合は、ご自身で制御してください（開発環境以外では `output` を省略する、あるいは `options` を使用するなど）。出力バリデーションは、そのままではワイヤー非互換なレスポンスとして出荷されてしまうバグを未然に防ぎます。

## アンチパターン {#anti-patterns}

- **すべてのメソッドにインラインでスキーマを書く。** スキーマは（`schemas.ts` ファイルなどに）1 か所で定義してインポートしてください。インラインのスキーマはサーバーとクライアント間の乖離（ドリフト）を招きます。
- **すべてのメソッドの出力をバリデーションする。** 出力スキーマは `@Public` メソッド用に留めてください。内部メソッドは TypeScript によって型付けされているため、そこでの実行時バリデーションは利点のないオーバーヘッドになります。
