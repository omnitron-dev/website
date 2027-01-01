---
id: "ja/reference/protocol"
slug: "/ja/docs/reference/protocol"
title: "プロトコルと HTTP プリミティブ"
description: "サーバーおよびブラウザーのクライアントで使用される共通のワイヤーコントラクトと HTTP 機構。"
locale: "ja"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# プロトコルと HTTP プリミティブ {#protocol-and-http-primitives}

2 つのパッケージに、Titan とブラウザークライアントが共有する定義が含まれています。
ほとんどのアプリケーションでは、より高レベルの
[サーバー](../titan/netron.md)および[クライアント](../frontend/netron/browser.md)の
API を使用します。これらのパッケージは、アダプターの構築、ワイヤーコントラクトの確認、
または互換性の診断を行う際に重要になります。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| エクスポート群 | 目的 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`、`netron-browser`、および `netron-react` 間で共有される単一の信頼できる情報源（Single Source of Truth）としての型付きサービスコントラクト |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別子の生成とそのワイヤー上の制限値 |
| `Definition`, `Reference` | サービス定義とリモート参照 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共有されるサービス記述の型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | パケットの構築、オペレーションコード、およびストリーム種別 |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | ミニファイされたビルドでもルーティング名が保持されるよう、Titan とブラウザーのピア間で共有される明示的なワイヤータスク名 |
| `RemoteSubscriptions` | Titan の `RemotePeer` とブラウザーの `WebSocketPeer` が使用する、接続ごとの共有サブスクリプションコーディネーター。同時リスナーを 1 つのリモート `subscribe` に統合し、受け入れ前に到着した受信 `emit` パケットを確認応答（acknowledge）して順序付きリプレイのために最大 `1000` 件の保留イベント（`maxQueued`）をキューに入れ、拒否時にはキュー内のイベントを破棄し、リプレイエラーを `onReplayError` にルーティングし、切断時には保留中の操作をクリアまたは拒否します |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 両端で共有されるエラー分類体系、HTTP エラーレスポンスのデコード、および `Retry-After` 遅延ヘルパー |
| `TitanError`, `AggregateError`, `ErrorPool` | 構造化された障害（`TitanError.responseStatus` はマップされた `httpStatus` とは別に生の HTTP トランスポートステータスを保持し、RPC ワイヤーエンベロープからは除外されます） |
| `createError`, `ensureError`, `isErrorCode` | エラーの構築と型の絞り込み |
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

このパッケージにはランタイム依存関係がありません。単なる数値定数の集合ではなく、
サービス定義、パケット形式、およびエラー階層も共有されています。
現在のソースツリーにおける正確なエクスポートについては、[API インデックス](./api-index.mdx)を確認してください。

互換性のあるパケットであっても、認証の確立やビジネスペイロードの検証を行うものではありません。
これらの関心事は、ドキュメントに記載された境界内に留めてください。
既存のオペレーションコードに独自の意味を割り当てないでください。プロトコルを拡張する場合は、
双方のピアが合意している必要があります。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| エクスポート | 責務 |
| --- | --- |
| `HttpCacheManager` | 共有される HTTP キャッシュ機構。`clear()` 時に世代 `scope` をローテーションし、`canContinue` 生存ガード付きでポリシー一致のシングルフライト統合を行う `getShared()`、`captureEntry()`、書き込み順序に基づく `maxEntries` + `maxSizeBytes` のエビクション（単一のサイズ超過エントリはバイパス）、およびインフライト無効化の切り離しを行います |
| `RetryManager` | リトライおよびローリングウィンドウ型サーキットブレーカー。HTTP `429` と同様に `408`、`5xx`、リセット、タイムアウトに対して `idempotent: true` を要求し（`maxDelay` および `2_147_483_647` ms を上限として `retryDelayFloorMs` を尊重）、タイマー境界を `RangeError` で検証し、オブザーバーの例外を分離し、ハーフオープン状態のプローブをフェンスします |
| `QueryBuilder` | 流暢な（Fluent）クエリ設定。リトライや `.background(interval)` 更新のためにオプションをスナップショットして `methodInput` をクローンし、`.optimistic()` と `.background()` の併用を拒否し、`.dedupe(intentId)` のスコープをトランスポート / キャッシュスコープ / サービス / メソッド / インテント / 楽観的フラグに限定し（キャッシュキーのみで楽観的書き込みを重複排除することはありません）、成功時に `.invalidateOn(tags)` を適用します |
| `ConfigurableProxy` | エグゼキューターをラップする流暢なリクエスト設定 |
| `IHttpRequestExecutor` | 設定済みリクエストを実行するためのアダプターコントラクト |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | アダプター間で共有されるリクエスト型 |
| `HttpCoreLogger` | 最小限のロギングコントラクト |

関連する型には `CacheOptions`、`CacheStats`、`RetryOptions`、
`RetryStats`、`CircuitBreakerOptions`、および `QueryOptions` があります。
このエントリポイントでは `RequestBatcher` はエクスポートされません。

エグゼキューターを実装する場合を除き、
[ブラウザークライアントの HTTP インターフェース](../frontend/netron/browser.md)
を優先して使用してください。キャッシュの無効化、キャンセル、および破棄の所有権を明確に定義してください。
副作用を伴うリクエストをリトライするのは、その操作のべき等性コントラクトが許可する場合のみにしてください。

## サーバーとクライアントを計画的にアップグレードする {#upgrade-server-and-client-deliberately}

アプリケーションの依存関係を固定し、ロックファイルを保持してください。意図したコントラクトに対して
コンパイルした上で、実際の呼び出しとエラーのラウンドトリップを検証してください。
サーバーを再ビルドしても、すでにデプロイされているクライアントが新しいコントラクトを取得するわけではありません。
[互換性](./compatibility.md)および[シリアライゼーション](../titan/netron/serialization.md)を参照してください。
