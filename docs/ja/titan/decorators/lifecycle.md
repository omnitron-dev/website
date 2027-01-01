---
sidebar_position: 2
id: "ja/titan/decorators/lifecycle"
slug: "/ja/docs/titan/decorators/lifecycle"
title: "ライフサイクルデコレーター"
description: "PostConstruct、PreDestroy — そしてインターフェースを優先すべき場面。"
locale: "ja"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# ライフサイクルデコレーター {#lifecycle-decorators}

ライフサイクル処理は2つの方法で宣言できます。`OnInit` / `OnDestroy`（`@omnitron-dev/titan` および `@omnitron-dev/titan/application` からエクスポート）や `OnStart` / `OnStop`（ルートエントリーではなく `@omnitron-dev/titan/application` からエクスポート）インターフェースを実装する方法と、メソッドを `@PostConstruct` / `@PreDestroy` でデコレートする方法です。

フレームワークは両者を同じように扱います。用途や意図に応じて選択してください。

## `@PostConstruct()` {#postconstruct}

コンテナがインスタンスを構築した後、依存関係順の `onInit` フェーズで実行されます。`OnInit.onInit()` の実装と同等です。

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

1つのクラスに複数の `@PostConstruct` メソッドがある場合、宣言順に実行されます。

## `@PreDestroy()` {#predestroy}

シャットダウン時の `onDestroy` フェーズで実行されます。`OnDestroy.onDestroy()` の実装と同等です。

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

1つのクラスに複数の `@PreDestroy` メソッドがある場合、宣言順に実行されます。（逆順になるのは *インスタンスやモジュール間* の破棄順序 — 依存先より先に依存元が破棄される — であり、単一クラス内の複数の `@PreDestroy` メソッドの順序ではありません。）

## インターフェース形式を優先すべき場面 {#when-to-prefer-the-interface-form}

インターフェース形式（`implements OnInit`）は次の場合に推奨されます。

- **単一目的のライフサイクル処理** — フェーズごとに1つのメソッドを持ち、型システムによってシグネチャが強制されます。
- **パブリック API** — クラスが型シグネチャでライフサイクルへの参加を宣言するため、コードを読む人にとって意図が明確になります。
- **ツールサポート** — IDE やフレームワークがインターフェースを検出し、より適切なオートコンプリートやクイックフィックスを提供できます。

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **プロバイダーは `onStart` / `onStop` を実行しません:** Nexus DI は、`@Service` および `@Injectable` プロバイダーに対して `onInit()` / `initialize()` / `@PostConstruct` と `dispose()` / `onDestroy()` / `@PreDestroy` のみを呼び出します。`onStart` / `onStop` は `@Module` クラス（`IModule`）に配置するか、`app.onStart()` / `app.onStop()` 経由で登録してください。

## デコレーターを優先すべき場面 {#when-to-prefer-decorators}

デコレーター形式は次の場合に便利です。

- **同じ種類のライフサイクルメソッドが複数ある場合** — `onInit` で2つの処理を実行したく、可読性のためにメソッドを分けたい場合：

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin パターン** — サブクラスにインターフェースの実装を強制することなく、基底クラスにライフサイクルの振る舞いを持たせたい場合。

## ライフサイクルフェーズとの対応 {#mapping-to-lifecycle-phases}

| デコレーター | 対応するインターフェース | 所有者 | フェーズ |
| ------------ | ------------------------ | ------ | -------- |
| `@PostConstruct` | `OnInit.onInit()` | プロバイダー（`@Injectable` / `@Service`） | `onInit` |
| — | `IModule.onStart(app)` / `app.onStart()` | `@Module` クラスおよび `Application` | `onStart` |
| — | `IModule.onStop(app)` / `app.onStop()` | `@Module` クラスおよび `Application` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` / `dispose()` | プロバイダー（`@Injectable` / `@Service`） | `onDestroy` |

`onStart` / `onStop` に対応するデコレーターはありません。これらのフックは個々の DI プロバイダーではなく、`@Module` クラス（`IModule`）および `Application`（`app.onStart` / `app.onStop`）に属するためです。モジュールクラスで `IModule` を実装するか、`app.onStart()` / `app.onStop()` フックを登録してください。

## アンチパターン {#anti-patterns}

- **同じクラスでデコレーターとインターフェースを混在させる。** 初期化フェーズにおいて、両者は*加算的ではありません*。クラスに `@PostConstruct` メソッドが1つでもある場合、コンテナはそれらを実行し、`onInit()` を**スキップ**します。両方が実行されることを前提にせず、クラスごとにどちらか1つのスタイルを選んでください。
- **private メソッドにライフサイクルデコレーターを付ける。** 動作はしますが、意図が不明瞭になります。メソッドが private であっても、ライフサイクル処理はクラスのパブリックコントラクトの一部です。
- **通常のメソッド内でライフサイクル処理を行う。** コンストラクターや遅延された `setImmediate` から `await this.warmCache()` を呼び出すと、フレームワークの実行順序保証をバイパスしてしまいます。適切なフックを使用してください。
