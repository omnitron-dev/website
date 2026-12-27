---
id: "ja/reference/protocol"
slug: "/ja/docs/reference/protocol"
title: "プロトコルと HTTP プリミティブ"
description: "サーバーとブラウザーのクライアントが共有するワイヤ契約と HTTP 機構。"
locale: "ja"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# プロトコルと HTTP プリミティブ {#protocol-and-http-primitives}

2 つのパッケージが、Titan とブラウザーのクライアントで共有される定義を保持しています。
ほとんどのアプリケーションでは、より高レベルの[サーバー](../titan/netron.md) API と[クライアント](../frontend/netron/browser.md) API を使用します。
これらのパッケージは、アダプターの構築、ワイヤ契約の検査、または互換性の診断を行う際に重要になります。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| エクスポート群 | 用途 |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別子の生成とそのワイヤ上の上限 |
| `Definition`, `Reference` | サービス定義とリモート参照 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共有されるサービス記述型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | パケットの構築、操作コード、ストリーム種別 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | 双方で共有されるエラー分類体系 |
| `TitanError`, `AggregateError`, `ErrorPool` | 構造化された失敗表現 |
| `createError`, `ensureError`, `isErrorCode` | エラーの構築と型の絞り込み |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 呼び出し元とトランスポート向けの分類 |
| `getErrorName`, `getDefaultMessage` | 安定した名称とフォールバック説明 |

このパッケージにはランタイム依存関係がありません。単なる数値定数の集合ではなく、サービス定義、パケット形式、エラー階層も共有されます。現在のソースツリーにおける正確なエクスポートについては、[API インデックス](./api-index.mdx)を確認してください。

互換性のあるパケットであっても、認証の成立やビジネス上のペイロードの妥当性検証を意味するものではありません。これらの関心事は、文書化された境界に留めてください。
既存の操作コードに独自の意味を割り当てないでください。プロトコルを拡張する場合は、双方のピア間で合意する必要があります。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| エクスポート | 責務 |
| --- | --- |
| `HttpCacheManager` | 共有 HTTP キャッシュの仕組み |
| `RetryManager` | リトライおよびサーキットブレーカーの挙動 |
| `QueryBuilder` | クエリ設定 |
| `ConfigurableProxy` | エグゼキューターをラップする流れるようなリクエスト設定 |
| `IHttpRequestExecutor` | 設定済みリクエストを実行するためのアダプター契約 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | アダプター間で共有されるリクエスト型 |
| `HttpCoreLogger` | 最小限のロギング契約 |

付随する型には、`CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions`、`QueryOptions` があります。
このエントリーポイントからは `RequestBatcher` はエクスポートされません。

エグゼキューターを実装する場合を除き、[ブラウザーのクライアントの HTTP インターフェース](../frontend/netron/browser.md)を優先して使用してください。キャッシュの無効化、キャンセル、および破棄の所有権を明確に定義してください。副作用を伴うリクエストのリトライは、操作の冪等性契約で許容されている場合にのみ実行してください。

## サーバーとクライアントを計画的にアップグレードする {#upgrade-server-and-client-deliberately}

アプリケーションの依存関係を固定し、ロックファイルを保持してください。意図した契約に対してコンパイルした上で、実際の呼び出しとエラーの往復動作を検証してください。
サーバーを再ビルドしても、すでにデプロイ済みのクライアントが新しい契約を自動的に取得することはありません。[互換性](./compatibility.md)および[シリアライゼーション](../titan/netron/serialization.md)を参照してください。
