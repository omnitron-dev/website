---
sidebar_position: 2
id: "ja/titan/decorators/lifecycle"
slug: "/ja/docs/titan/decorators/lifecycle"
title: "ライフサイクルデコレーター"
description: "PostConstruct、PreDestroy、およびインターフェースを優先すべき場面について解説します。"
locale: "ja"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# ライフサイクルデコレーター {#lifecycle-decorators}

ライフサイクル処理は、2つの方法で宣言できます。1つは `OnInit` / `OnStart` / `OnStop` / `OnDestroy` インターフェースを実装する方法、もう1つはメソッドを `@PostConstruct` / `@PreDestroy` でデコレートする方法です。

フレームワークは両者を同一のものとして扱います。目的に応じて使い分けてください。

## `@PostConstruct()` {#postconstruct}

コンテナがインスタンスを構築した後、依存関係の順序に従った `onInit` フェーズで実行されます。`OnInit.onInit()` を実装するのと同等です。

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

1つのクラスに複数の `@PostConstruct` メソッドがある場合は、宣言された順に実行されます。

## `@PreDestroy()` {#predestroy}

シャットダウン時の `onDestroy` フェーズで実行されます。`OnDestroy.onDestroy()` を実装するのと同等です。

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

1つのクラスに複数の `@PreDestroy` メソッドがある場合は、宣言された順に実行されます。（破棄順序が逆順になるのは *インスタンスやモジュール間* であり、依存元が依存先より先に破棄されます。単一クラス内の複数の `@PreDestroy` メソッドの順序は逆転しません。）

## インターフェース形式を優先すべき場面 {#when-to-prefer-the-interface-form}

インターフェース形式（`implements OnInit`）は、次のような場合に推奨されます。

- **単一目的のライフサイクル処理** — フェーズごとに1つのメソッドを持ち、型システムによってシグネチャが強制されます。
- **パブリック API** — クラスが型シグネチャ上でライフサイクルへの参加を明示するため、コードの読み手にとって分かりやすくなります。
- **ツールサポート** — IDE やフレームワークがインターフェースを検出し、より適切なオートコンプリートやクイックフィックスを提供できます。

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## デコレーターを優先すべき場面 {#when-to-prefer-decorators}

デコレーター形式は、次のような場合に便利です。

- **同じ種類のライフサイクルメソッドが複数ある場合** — `onInit` 時に2つの処理を実行したく、可読性のためにメソッドを分けたい場合です。

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin パターン** — 基底クラスが、サブクラスにインターフェースの実装を強制することなくライフサイクルの振る舞いを持たせたい場合です。

## ライフサイクルフェーズとの対応 {#mapping-to-lifecycle-phases}

| デコレーター | 同等のインターフェース | フェーズ |
| ----------------- | -------------------- | ----------- |
| `@PostConstruct` | `OnInit.onInit()` | `onInit` |
| — | `OnStart.onStart()` | `onStart` |
| — | `OnStop.onStop()` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` に対応するデコレーターはありません。`onInit`/`onStart` と `onStop`/`onDestroy` の区別は意味的に重要であり、フレームワークとしてはフェーズごとに明示的に選択してほしいため、インターフェースによって選択を強制する設計になっています。

`onStart` / `onStop` の処理には、インターフェースを実装してください。

## アンチパターン {#anti-patterns}

- **同じクラス内でデコレーターとインターフェースを混在させること。** init フェーズにおいて、これら2つは*加算的ではありません*。クラスに `@PostConstruct` メソッドが1つでもある場合、コンテナはそれらを実行し、`onInit()` を**スキップ**します。両方が実行される前提で実装せず、クラスごとにどちらか一方のスタイルを選んでください。
- **private メソッドにライフサイクルデコレーターを付けること。** 動作はしますが、意図が不明瞭になります。メソッドが private であっても、ライフサイクル処理はクラスの公開コントラクトの一部です。
- **通常のメソッド内でライフサイクル処理を行うこと。** コンストラクタや遅延実行の `setImmediate` から `await this.warmCache()` を呼び出すと、フレームワークの順序保証がバイパスされてしまいます。適切なフックを使用してください。
