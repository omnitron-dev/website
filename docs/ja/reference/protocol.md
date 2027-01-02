---
id: "ja/reference/protocol"
slug: "/ja/docs/reference/protocol"
title: "プロトコルと HTTP プリミティブ"
description: "サーバーとブラウザクライアントが共有するワイヤコントラクトと HTTP 機構。"
locale: "ja"
canonicalId: "reference/protocol"
canonicalSha256: "6dfa8bfe430381a2"
---

# プロトコルと HTTP プリミティブ {#protocol-and-http-primitives}

2 つのパッケージが、Titan とブラウザクライアントの間で共有される定義を保持しています。ほとんどのアプリケーションでは、より高レベルな[サーバー](../titan/netron.md) API と[クライアント](../frontend/netron/browser.md) API を使用します。これらのパッケージは、アダプターを構築したり、ワイヤコントラクトを調査したり、互換性を診断したりする際に重要になります。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| エクスポート群 | 目的 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`、`netron-browser`、`netron-react` 全体で共有される、単一の信頼できる情報源（Single Source of Truth）としての型付きサービスコントラクト |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別子の生成とそのワイヤ上の制限値 |
| `Definition`, `Reference` | サービス定義とリモート参照 |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共有されるサービス記述型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | パケット構築、オペレーションコード、ストリーム種別 |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | ミニファイされたビルドでもルーティング名が保持されるように、Titan とブラウザピア間で共有される明示的なワイヤタスク名 |
| `RemoteSubscriptions` | Titan の `RemotePeer` とブラウザの `WebSocketPeer` で使用される共有の接続単位サブスクリプションコーディネーター：同時リスナーを 1 つのリモート `subscribe` に統合し、受け入れ前に到着した受信 `emit` パケットを確認応答して順序どおりのリプレイ用に最大 `1000` 件の保留イベント（`maxQueued`）をキューに入れ、拒否時にはキュー内のイベントを破棄し、リプレイエラーを `onReplayError` にルーティングし、切断時には保留中の操作をクリアまたは拒否します |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 双方で共有されるエラー分類、HTTP エラーレスポンスのデコード、および `Retry-After` 遅延ヘルパー |
| `TitanError`, `AggregateError`, `ErrorPool` | 構造化されたエラー（`TitanError.responseStatus` はマップされた `httpStatus` とは別に生の HTTP トランスポートステータスを保持し、RPC ワイヤエンベロープからは除外されます） |
| `createError`, `ensureError`, `isErrorCode` | エラーの生成と型の絞り込み |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 呼び出し元およびトランスポート向けの分類 |
| `getErrorName`, `getDefaultMessage` | 安定したエラー名とフォールバック説明 |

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

このパッケージにはランタイム依存関係がありません。単なる数値定数の集まりではなく、サービス定義、パケット形式、エラー階層も共有されています。現在のソースツリーにおける正確なエクスポートについては、[API インデックス](./api-index.mdx)を確認してください。

互換性のあるパケットであっても、認証が確立されたり、ビジネスペイロードが検証されたりするわけではありません。これらの関心事は、ドキュメント化された境界に留めてください。既存のオペレーションコードに独自の意味を割り当てないでください。プロトコルを拡張する場合は、双方のピアで合意する必要があります。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| エクスポート | 責務 |
| --- | --- |
| `HttpCacheManager` | 共有される HTTP キャッシュ機構：`clear()` 時にローテーションされる世代 `scope`、`canContinue` 生存ガードを備えた `getShared()` のポリシー一致単一フライト結合、`captureEntry()`、書き込み順の `maxEntries` + `maxSizeBytes` によるエビクション（単一でサイズ超過のエントリはバイパス）、および処理中の無効化の切り離し |
| `RetryManager` | リトライとローリングウィンドウ方式のサーキットブレーカー：`408`、`5xx`、リセット、タイムアウトに加えて HTTP `429` に対しても `idempotent: true` を要求し（`maxDelay` および `2_147_483_647` ms を上限として `retryDelayFloorMs` を尊重）、`RangeError` でタイマー境界を検証し、オブザーバーの例外を分離し、ハーフオープンプローブをフェンスします |
| `QueryBuilder` | 流暢なクエリ設定：オプションをスナップショット化し、リトライや `.background(interval)` 更新のために `methodInput` をクローンし、`.optimistic()` + `.background()` の併用を拒否し、`.dedupe(intentId)` のスコープを transport/cache-scope/service/method/intent/optimistic に限定し（オプティミスティック書き込みをキャッシュキーのみで重複排除することは決してありません）、成功時に `.invalidateOn(tags)` を適用します |
| `ConfigurableProxy` | エグゼキューターをラップする流暢なリクエスト設定 |
| `IHttpRequestExecutor` | 設定済みリクエストを実行するためのアダプターコントラクト |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | アダプター間で共有されるリクエスト型 |
| `HttpCoreLogger` | 最小限のロギングコントラクト |

関連する型には、`CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions`、および `QueryOptions` が含まれます（`QueryOptions.customMiddleware` は型上では宣言されていますが、`v0.4.49` 時点のランタイムでは実装されていない点に注意してください）。
このエントリーポイントからは `RequestBatcher` はエクスポートされません。

エグゼキューターを実装する場合を除き、[ブラウザクライアントの HTTP インターフェース](../frontend/netron/browser.md)の使用を優先してください。キャッシュの無効化、キャンセル、および破棄の所有権を明確に定義してください。副作用を伴うリクエストをリトライするのは、その操作のべき等性コントラクトで許可されている場合のみにしてください。

## サーバーとクライアントを計画的にアップグレードする {#upgrade-server-and-client-deliberately}

アプリケーションの依存関係を固定し、ロックファイルを保持してください。目的のコントラクトに対してコンパイルしたうえで、実際のリクエスト呼び出しとエラーのラウンドトリップを検証してください。サーバーを再ビルドしても、すでにデプロイ済みのクライアントが新しいコントラクトを自動的に取得することはありません。[互換性](./compatibility.md)および[シリアライズ](../titan/netron/serialization.md)を参照してください。
