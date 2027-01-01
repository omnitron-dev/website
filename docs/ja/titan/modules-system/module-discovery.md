---
sidebar_position: 3
id: "ja/titan/modules-system/module-discovery"
slug: "/ja/docs/titan/modules-system/module-discovery"
title: "モジュール検出"
description: "モジュールの検出、読み込み、および順序付けの仕組みについて説明します。"
locale: "ja"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# モジュール検出 {#module-discovery}

`Application.create(...)` におけるモジュール検出は、**デフォルトで明示的**です。
`autoDiscovery: true` / `scanPaths` または `app.discoverModules()` によって
ファイルシステム検出を有効にしない限り、アプリケーションが読み込むすべてのモジュールは、
ルートモジュールの `imports` グラフから到達可能である必要があります
（なお、`titan()` の簡易 API ではデフォルトで `autoDiscovery: true` が有効になっています）。

## 検出ウォーク {#the-discovery-walk}

`Application.create(RootModule)` を実行すると、次の処理が行われます。

1. ルートモジュールがレジストリに追加されます。
2. ルートモジュールの各 `import` が走査されます。
3. インポートされた各モジュールについて、その `import` が走査されます。
4. 新しいモジュールが現れなくなるまで、幅優先で検出が続行されます。
5. 一意な各モジュールは 1 回だけ登録されます。

その結果、トポロジカルソートされたモジュールリストが得られます。
依存関係が依存先より先に登録されるように、プロバイダーはこの順序でコンテナに登録されます。

## 明示的である理由 {#why-this-is-explicit}

代替手段である自動的なファイルシステムスキャンには、3 つの深刻な問題があります。

- **意図しない挙動。** 誤ったディレクトリにファイルを追加すると、コードが暗黙のうちに読み込まれてしまいます。ファイル名を変更すると、`git diff` には現れない形でランタイムの挙動が変化します。
- **テストの脆弱性。** 部分的なモジュールセットを読み込むテストでは、起動時の状態が本番環境と乖離してしまいます。
- **起動の遅延。** ファイルシステムの走査はスケールしにくいのに対し、明示的なインポートの計算量は O(repo-size)（リポジトリサイズ）ではなく、O(actually-loaded-modules)（実際に読み込まれるモジュール数）に比例します。

明示的なグラフでは `imports: [...]` を数行余分に記述するだけで、コードに書かれたとおりの正確なランタイムが得られます。

## 登録される情報 {#the-registered-set}

検出後、レジストリには以下の情報が保持されます。

| プロパティ | 型 |
| ------------------------------------- | --------------------- |
| モジュールクラスの参照 | `Function` |
| モジュール名（デフォルトはクラス名） | `string` |
| モジュールバージョン（任意） | `string` |
| 静的または動的フラグ | `boolean` |
| 解決済みインポート（重複排除後） | `IModule[]` |
| 解決済みプロバイダー | `Provider[]` |
| 解決済みエクスポート | `Token[]` |

`module:registered` イベントを使用するか、`app.modules` を通じてプログラムから確認できます。

## 循環の検出 {#detecting-cycles}

検出ウォークではモジュール間の循環が検出されます。循環がある場合、起動時に完全な循環パスとともにエラーがスローされます。

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

（モジュールインポートの循環は `TitanError` として表面化します。DI コンテナ内でのプロバイダーレベルの依存関係の循環は、Nexus の別のエラーである `CircularDependencyError` になります。）

修正方法は構造的なアプローチをとることです。共通部分を第 3 のモジュールに抽出するか、（多くの場合はコールバックやインターフェースを介して）依存関係の 1 つを逆転させます。
[循環依存関係](../di/circular-dependencies.md)を参照してください。

## 遅延読み込み {#lazy-loading}

アプリケーションによっては、モジュールをオンデマンドで読み込みたい場合があります（本番環境に含まれていても毎回の起動時に実行すべきではない管理機能や、フィーチャーフラグで有効化されるオプションの統合機能など）。

起動後の動的なモジュール登録には、`Application` が `app.registerDynamic(module)` を公開しています。起動時の選択には、次のパターンが推奨されます。

- **条件付きインポート。** 起動時にルートモジュールの `imports` 配列を条件付きで構築します。

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **条件付きプロバイダー。** モジュール内で、設定フラグが設定されている場合のみプロバイダーを登録します。これには Nexus の `ConditionalProvider` 型を使用します。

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

  条件付きフィールドは `condition`（`ResolutionContext` に対する述語）と `fallback`（条件が false の場合に使用されるプロバイダー）です。`@omnitron-dev/titan/nexus` の `createConditionalProvider` ヘルパーも同じ構造を生成します。

これらは `Application.create` 時に決定されます。実行時の真に動的な読み込みおよびアンロードはマルチアプリケーション領域の責務であるため、その場合は Omnitron オーケストレーターを使用してください。

プロバイダーの登録と解決については、[依存性注入](../di/overview.md)を参照してください。
