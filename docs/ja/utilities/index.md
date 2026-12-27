---
sidebar_position: 1
id: "ja/utilities/index"
slug: "/ja/docs/utilities"
title: "概要"
description: "Promise、ID、イベント、バイナリデータ、または検索可能なナレッジベース向けのユーティリティを選択します。"
locale: "ja"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# ユーティリティ {#utilities}

これらのパッケージは個別にインストールでき、Omnitron のリリースバージョンを共有しています。アプリケーションに適したものを選択してください。

| タスク | パッケージ | 提供される機能 |
| --- | --- | --- |
| 非同期処理を調整する | [Common](./common.md) | Promise ヘルパー、上限付き並行処理、型述語、データ構造 |
| URL セーフな識別子を生成する | [Cuid](./cuid.md) | 衝突耐性のある文字列 ID |
| プロセス内でイベントを配信する | [EventEmitter](./eventemitter.md) | 並列・直列・リダクションモードを備えたリスナー |
| 保存や転送のために値をエンコードする | [MessagePack](./msgpack.md) | 追加の型用の登録済み拡張機能を備えたバイナリシリアライズ |
| 検索用にコードベースをインデックス化する | [KB](./kb.md) | ソース抽出、インデックス作成、クエリ検索 |

## 利用されている箇所 {#where-theyre-used}

Titan Events はイベントバスに EventEmitter を使用しています。Netron のパケットシリアライザーはバイナリ RPC に MessagePack を使用しています。Omnitron CLI は `omnitron kb mcp` を通じて KB の検索とインデックス作成機能をエージェントに公開しています。

## 単体での利用 {#standalone-use}

Node.js プロジェクトで値をラウンドトリップ（シリアライズ／デシリアライズ）するには、コーデックをインストールして 2 つの操作をインポートします。

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

パッケージマネージャーは、Common を含むコーデックのランタイム依存関係をインストールします。その他のプラットフォームパッケージとその役割については、[パッケージ一覧](../reference/packages.md)を参照してください。
