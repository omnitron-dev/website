---
sidebar_position: 1
id: "ja/titan/validation/overview"
slug: "/ja/docs/titan/validation/overview"
title: "バリデーション"
description: "サービス境界におけるスキーマ駆動の入力バリデーションです。"
locale: "ja"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# バリデーション {#validation}

サービスの役割は、入力を信頼できる状態で扱うことです。そのためには、入力がどのような*構造*を持つべきかをフレームワークが把握している必要があります。Titan のバリデーションシステムはサービス境界で Zod スキーマを使用しており、宣言的で高速、かつ型安全です。

## Titan が検証する対象 {#what-titan-validates}

デフォルトでは、**明示的に指定したものだけ**を検証します。Titan はすべてのパラメーターを自動検証しません。型システムによってすでに保証が得られている場合でも、すべてのメソッドにスキーマを強制することになるためです。

バリデーションが効果を発揮する箇所は次のとおりです。

| 境界                                                     | バリデーション |
| -------------------------------------------------------- | -------------- |
| Netron クライアントから呼び出される `@Public` メソッド   | 必要           |
| 同一プロセス内の別の `@Service` から呼び出される内部メソッド | 任意           |
| クラス内のプライベートヘルパー                           | 不要           |
| コンストラクターパラメーター                             | 不要           |

基本原則は、*信頼境界*で検証することです。`@Public` メソッドは典型的な信頼境界であり、ネットワーク越しに届くデータはスキーマに従ってパースされるまで信頼できないものとして扱われます。

## 最小限の例 {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` はメソッドの**第 1 引数**を `input` に照らして検証します。一般的なケース向けには、短縮形の `@ValidateInput(schema, options?)` および `@ValidateOutput(schema, options?)` も用意されています。

`create` の本体は、入力がバリデーションを通過した場合にのみ実行されます。通過しなかった場合、呼び出し元にはスキーマのフィールド単位のエラーメッセージを含む型付きの `ValidationError` が返されます。

## バリデーションの実行フロー {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

バリデーションはメソッド本体の**実行前**に、Netron の呼び出しディスパッチの一部として行われます。

1. トランスポートがバイト列を受信します。
2. msgpack が呼び出しの引数オブジェクトへとデコードします。
3. `@Validate({ input })`（またはクラスレベルの `@Contract`）が、メソッドの第 1 引数に対してスキーマを実行します。
4. 成功時：パース済み（および必要に応じて変換済み）の値が元の入力を置き換え、メソッド本体は信頼された値を使って実行されます。
5. 失敗時：`ValidationError` がクライアントに返され、メソッド本体は実行されません。

スキーマは呼び出しごとではなく、デコレーターの評価時に**事前コンパイル**されます。一般的なスキーマであれば、1 回の呼び出しあたりのバリデーションのオーバーヘッドはマイクロ秒単位です。

## 表現できる内容 {#what-you-can-express}

Zod により、次の機能をすべて利用できます。

- プリミティブ型（`string`、`number`、`boolean`、`date`）
- 複合型（`object`、`array`、`tuple`、`union`、`intersection`）
- リファインメント（`min`、`max`、`regex`、`email`、カスタム述語）
- 変換（`trim`、`toLowerCase`、カスタムマップ）
- 判別共用体（`z.discriminatedUnion`）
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

TypeScript の型 `z.infer<typeof OrderSchema>` が、メソッド本体で参照される型になります。

## バリデーション結果のオプション {#validation-result-options}

動作はコントラクトの `options`（`ValidationOptions`）によって制御されます。`mode` フィールドは未知のキーの扱いを決定します。

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

その他の `ValidationOptions` には、`abortEarly`、`coerce`、`errorFormat`（`'simple' | 'detailed'`）、`errorMap`、`cacheValidators` があります。正確なデフォルト値はスキーマによって異なります（通常の `z.object` は `.strict()` や `.passthrough()` が指定されていない限り未知のキーを除去します）。本番環境の API では明示的に指定してください。

## 関連ページ {#read-on}

| ページ                                            | 読むタイミング                                                       |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| [コントラクト](./contracts.md)                    | メソッドごとの入力・出力スキーマをコントラクトとして定義したい場合   |
| [エラーハンドリング](./error-handling.md)         | バリデーション失敗時にクライアントへ返される内容を確認したい場合     |
