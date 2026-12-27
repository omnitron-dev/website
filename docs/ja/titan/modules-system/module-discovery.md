---
sidebar_position: 3
id: "ja/titan/modules-system/module-discovery"
slug: "/ja/docs/titan/modules-system/module-discovery"
title: "モジュールの検出"
description: "モジュールの検索、読み込み、および順序付けの方法について説明します。"
locale: "ja"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# モジュールの検出 {#module-discovery}

モジュールの検出は**明示的**に行われます。Titan は起動時にファイルシステムをスキャンしてモジュールを探すことはしません。アプリケーションが読み込むすべてのモジュールは、ルートモジュールの `imports` グラフから到達可能です。

## 検出の走査手順 {#the-discovery-walk}

`Application.create(RootModule)` が実行されると、次の処理が行われます。

1. ルートモジュールがレジストリに追加されます。
2. ルートモジュールの各 `import` が走査されます。
3. インポートされた各モジュールについて、その `import` が走査されます。
4. 新しいモジュールが現れなくなるまで、幅優先で検出が続行されます。
5. 一意な各モジュールは、それぞれ厳密に 1 回だけ登録されます。

その結果、トポロジカルソートされたモジュールリストが得られます。依存先が依存元よりも先に配置されるよう、プロバイダーはこの順序でコンテナに登録されます。

## 明示的である理由 {#why-this-is-explicit}

代替手段であるファイルシステムの自動スキャンには、次の 3 つの深刻な問題があります。

- **予期せぬ挙動。** 誤ったディレクトリにファイルを追加すると、コードが暗黙的に読み込まれてしまいます。また、ファイル名を変更すると、`git diff` には現れない形でランタイムの挙動が変化します。
- **テストの脆弱性。** モジュールの一部だけを読み込むテストは、起動時の本番環境と動作が乖離してしまいます。
- **起動の遅延。** ファイルシステムの走査はスケーラビリティに乏しいですが、明示的なインポートは O(リポジトリサイズ) ではなく O(実際に読み込まれるモジュール数) で済みます。

明示的なグラフでは `imports: [...]` を数行余分に記述する必要がありますが、その見返りとして、コードに記述した通りの正確なランタイム動作が得られます。

## 登録される情報 {#the-registered-set}

検出の完了後、レジストリは次の情報を保持します。

| プロパティ                            | 型                    |
| ------------------------------------- | --------------------- |
| モジュールクラスへの参照              | `Function`            |
| モジュール名（デフォルトはクラス名）  | `string`              |
| モジュールバージョン（省略可能）      | `string`              |
| 静的・動的フラグ                      | `boolean`             |
| 解決済みのインポート（重複排除後）    | `IModule[]`           |
| 解決済みのプロバイダー                | `Provider[]`          |
| 解決済みのエクスポート                | `Token[]`             |

これらの情報は、`module:registered` イベントを通じて、またはプログラムから `app.modules` を通じて確認できます。

## 循環の検出 {#detecting-cycles}

検出の走査では、モジュール間の循環も検出されます。循環が存在する場合、起動時に完全な循環パスを含むエラーがスローされます。

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

（モジュールインポートの循環は `TitanError` として表面化します。DI コンテナ内におけるプロバイダーレベルの依存関係の循環は、これとは別に Nexus の `CircularDependencyError` となります。）

修正方法は構造的なアプローチです。共有部分を第 3 のモジュールに抽出するか、（多くの場合コールバックやインターフェースを介して）依存関係のいずれかを反転させます。詳しくは [循環依存](../di/circular-dependencies.md) を参照してください。

## 遅延読み込み {#lazy-loading}

アプリケーションによっては、モジュールをオンデマンドで読み込みたい場合があります（本番環境に同梱されているものの毎回の起動時には実行すべきでない管理機能や、フィーチャーフラグで有効化されるオプションの連携機能など）。

Titan には、実行時の組み込みの遅延モジュール読み込み機能はありません。推奨されるパターンは次のとおりです。

- **条件付きインポート。** 起動時に条件に応じてルートモジュールの `imports` 配列を構築します。

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **条件付きプロバイダー。** モジュール内部で、Nexus の `ConditionalProvider` 型を使用し、設定フラグが設定されている場合にのみプロバイダーを登録します。

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  条件付きフィールドは、`condition`（`ResolutionContext` に対する述語）と `fallback`（条件が false の場合に使用されるプロバイダー）です。`@omnitron-dev/titan/nexus` の `createConditionalProvider` ヘルパーでも同じ形式を生成できます。

これらは `Application.create` の時点で決定されます。実行時の真に動的な読み込みおよびアンロードはマルチアプリケーションの領域となるため、その場合は Omnitron オーケストレーターを使用してください。

プロバイダーの登録と解決については、[依存性注入](../di/overview.md)を参照してください。
