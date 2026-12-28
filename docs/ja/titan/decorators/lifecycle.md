---
sidebar_position: 2
id: "ja/titan/decorators/lifecycle"
slug: "/ja/docs/titan/decorators/lifecycle"
title: "ライフサイクルデコレーター"
description: "PostConstruct と PreDestroy、およびインターフェース形式を優先すべき場面について解説します。"
locale: "ja"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# ライフサイクルデコレーター {#lifecycle-decorators}

ライフサイクル処理は 2 通りの方法で宣言できます。`OnInit` / `OnDestroy`（`@omnitron-dev/titan` および `@omnitron-dev/titan/application` からエクスポート）や `OnStart` / `OnStop`（ルートエントリーではなく `@omnitron-dev/titan/application` からエクスポート）の各インターフェースを実装する方法と、メソッドに `@PostConstruct` / `@PreDestroy` デコレーターを付与する方法です。

フレームワークはこれらを同一のものとして扱います。意図に応じて使い分けてください。

## `@PostConstruct()` {#postconstruct}

コンテナーがインスタンスを構築した後、依存関係の順序に従った `onInit` フェーズで実行されます。`OnInit.onInit()` を実装することと同等です。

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

1 つのクラスに複数の `@PostConstruct` メソッドがある場合、宣言順に実行されます。

## `@PreDestroy()` {#predestroy}

シャットダウン時の `onDestroy` フェーズで実行されます。`OnDestroy.onDestroy()` を実装することと同等です。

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

1 つのクラスに複数の `@PreDestroy` メソッドがある場合、宣言順に実行されます。（破棄順序が逆順になるのは *インスタンスやモジュール間* においてであり — 依存先より先に依存元が破棄されます — 単一クラス内の複数の `@PreDestroy` メソッドの実行順ではありません。）

## インターフェース形式を優先すべき場面 {#when-to-prefer-the-interface-form}

以下の場合はインターフェース形式（`implements OnInit`）を推奨します。

- **単一目的のライフサイクル処理** — フェーズごとにメソッドが 1 つであり、型システムによってシグネチャが強制されます。
- **公開 API** — クラスが型シグネチャ上でライフサイクルへの参加を宣言するため、コードを読む人に対して意図が明確になります。
- **ツールサポート** — IDE やフレームワークがインターフェースを検出し、より優れた自動補完やクイックフィックスを提供できます。

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## デコレーターを優先すべき場面 {#when-to-prefer-decorators}

以下の場合はデコレーター形式が有用です。

- **同じ種類のライフサイクルメソッドが複数ある場合** — `onInit` 時に 2 つの処理を実行したく、可読性のためにメソッドを分けたい場合:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin パターン** — 基底クラスでライフサイクルの振る舞いを定義しつつ、サブクラスにインターフェースの実装を強制したくない場合。

## ライフサイクルフェーズとの対応 {#mapping-to-lifecycle-phases}

| デコレーター | 対応するインターフェース | フェーズ |
| --- | --- | --- |
| `@PostConstruct` | `OnInit.onInit()` | `onInit` |
| — | `OnStart.onStart()` | `onStart` |
| — | `OnStop.onStop()` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` に対応するデコレーターはありません。これは `onInit` / `onStart` および `onStop` / `onDestroy` の区別が意味的に重要であるためであり、フレームワークとしてはフェーズに応じた選択を求め、インターフェースによってその選択を強制するためです。

`onStart` / `onStop` の処理にはインターフェースを実装してください。

## アンチパターン {#anti-patterns}

- **同じクラス内でデコレーターとインターフェースを混在させる。** 初期化フェーズにおいて、両者は *加算的ではありません*。クラスに `@PostConstruct` メソッドが 1 つでもある場合、コンテナーはそれらを実行し、`onInit()` を **スキップします**。両方が実行される前提にせず、クラスごとにどちらか一方のスタイルを選んでください。
- **private メソッドにライフサイクルデコレーターを付ける。** 動作はしますが、意図が不明瞭になります。メソッドが private であっても、ライフサイクル処理はクラスの公開コントラクトの一部です。
- **通常のメソッド内でライフサイクル処理を行う。** コンストラクターや遅延させた `setImmediate` から `await this.warmCache()` を呼び出すと、フレームワークによる順序保証がバイパスされます。適切なフックを使用してください。
