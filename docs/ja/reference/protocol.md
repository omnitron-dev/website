---
id: "ja/reference/protocol"
slug: "/ja/docs/reference/protocol"
title: "プロトコルと HTTP プリミティブ"
description: "サーバーおよびブラウザー・クライアントで使用される共有のワイヤ契約と HTTP 機構。"
locale: "ja"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# プロトコルと HTTP プリミティブ {#protocol-and-http-primitives}

Titan とブラウザー・クライアントが共有する定義は、2 つのパッケージにまとめられています。
ほとんどのアプリケーションでは、より高レベルの[サーバー](../titan/netron.md)および[クライアント](../frontend/netron/browser.md)
API を使用します。これらのパッケージは、アダプターを構築したり、ワイヤ契約を検査したり、
互換性を診断したりする場合に重要になります。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| エクスポート群 | 目的 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`、`netron-browser`、`netron-react` 間で共有される単一の信頼できる情報源としての型付きサービス契約 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別子の生成とそのワイヤ上限 |
| `Definition`, `Reference` | サービス定義とリモート参照 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共有されるサービス記述型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | パケット構築、オペレーションコード、ストリーム種別 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | 両端で共有されるエラー分類体系および HTTP エラーレスポンスのデコード |
| `TitanError`, `AggregateError`, `ErrorPool` | 構造化された障害 |
| `createError`, `ensureError`, `isErrorCode` | エラーの構築と型の絞り込み |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 呼び出し元およびトランスポート向けの分類 |
| `getErrorName`, `getDefaultMessage` | 安定した名前とフォールバック説明 |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

このパッケージにはランタイム依存関係がありません。単なる数値定数の集まりではなく、
サービス定義、パケット形式、エラー階層も共有されます。現在のソースツリーにおける
正確なエクスポートについては、[API インデックス](./api-index.mdx)を確認してください。

互換性のあるパケットであっても、認証が確立されたりビジネスペイロードが検証されたりするわけではありません。
それらの関心事は、ドキュメント化された境界にとどめてください。
既存のオペレーションコードに独自の意味を割り当てないでください。プロトコル拡張については、
双方のピアが合意している必要があります。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| エクスポート | 責務 |
| --- | --- |
| `HttpCacheManager` | 共有される HTTP キャッシュ機構 |
| `RetryManager` | リトライおよびサーキットブレーカーの動作 |
| `QueryBuilder` | クエリ設定 |
| `ConfigurableProxy` | エグゼキューターをラップする Fluent なリクエスト設定 |
| `IHttpRequestExecutor` | 設定済みリクエストを実行するためのアダプター契約 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | アダプター間で共有されるリクエスト型 |
| `HttpCoreLogger` | 最小限のロギング契約 |

関連する型には、`CacheOptions`、`CacheStats`、`RetryOptions`、
`RetryStats`、`CircuitBreakerOptions`、`QueryOptions` が含まれます。
このエントリーポイントは `RequestBatcher` をエクスポートしません。

エグゼキューターを実装する場合を除き、[ブラウザー・クライアントの HTTP インターフェース](../frontend/netron/browser.md)
を優先して使用してください。キャッシュの無効化、キャンセル、破棄の所有権を明確に定義してください。
副作用を伴うリクエストのリトライは、その操作のべき等性契約で許可されている場合にのみ行ってください。

## サーバーとクライアントを計画的にアップグレードする {#upgrade-server-and-client-deliberately}

アプリケーションの依存関係を固定し、ロックファイルを保持してください。
意図した契約に対してコンパイルしたうえで、実際の呼び出しとエラーのラウンドトリップを実行して検証してください。
サーバーを再ビルドしても、すでにデプロイ済みのクライアントが新しい契約を取得することはありません。
[互換性](./compatibility.md)および[シリアライゼーション](../titan/netron/serialization.md)も参照してください。
