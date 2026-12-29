---
id: "ja/reference/protocol"
slug: "/ja/docs/reference/protocol"
title: "プロトコルと HTTP プリミティブ"
description: "サーバーとブラウザークライアントで共有されるワイヤーコントラクトと HTTP 機構。"
locale: "ja"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# プロトコルと HTTP プリミティブ {#protocol-and-http-primitives}

2 つのパッケージが、Titan とブラウザークライアントで共有される定義を保持しています。ほとんどのアプリケーションでは、より高レベルの[サーバー](../titan/netron.md)および[クライアント](../frontend/netron/browser.md) API を使用します。これらのパッケージは、アダプターを構築したり、ワイヤーコントラクトを検査したり、互換性を診断したりする際に重要になります。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| エクスポート群 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`、`netron-browser`、および `netron-react` 全体で共有される、単一信頼源（Single Source of Truth）となる型付きサービスコントラクト |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 識別子の生成とそのワイヤー上の制限値 |
| `Definition`, `Reference` | サービス定義とリモート参照 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共有サービス記述型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | パケット構築、オペレーションコード、およびストリーム種別 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 双方で共有されるエラー分類体系、HTTP エラーレスポンスのデコード、および `Retry-After` 遅延ヘルパー |
| `TitanError`, `AggregateError`, `ErrorPool` | 構造化された障害情報（`TitanError.responseStatus` はマッピングされた `httpStatus` とは別に生の HTTP トランスポートステータスを保持し、RPC ワイヤーエンベロープからは除外されます） |
| `createError`, `ensureError`, `isErrorCode` | エラーの構築と型の絞り込み（narrowing） |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 呼び出し元およびトランスポート向けの分類 |
| `getErrorName`, `getDefaultMessage` | 安定したエラー名とフォールバック説明文 |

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

このパッケージにはランタイム依存関係がありません。単なる数値定数の集まりにとどまらず、サービス定義、パケット形式、エラー階層も共有されています。現在のソースツリーにおける正確なエクスポートについては、[API インデックス](./api-index.mdx)を確認してください。

互換性のあるパケットであっても、認証を確立したりビジネスペイロードを検証したりするものではありません。これらの関心事は、ドキュメントに記載された境界にとどめてください。既存のオペレーションコードに独自の意味を割り当てないでください。プロトコルを拡張する場合は、双方のピアで合意する必要があります。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| エクスポート | 責務 |
| --- | --- |
| `HttpCacheManager` | 共有 HTTP キャッシュ機構：`clear()` 時にローテーションされる世代 `scope`、`canContinue` 生存ガード付きでポリシー一致のシングル・フライト（single-flight）合流を行う `getShared()`、`captureEntry()`、書き込み順の `maxEntries` + `maxSizeBytes` によるエビクション（単一のサイズ超過エントリはバイパス）、およびインフライトの無効化デタッチメント |
| `RetryManager` | リトライおよびローリングウィンドウ方式のサーキットブレーカー：HTTP `429` に加え `408`、`5xx`、リセット、タイムアウトに対して `idempotent: true` を要求し（`retryDelayFloorMs` を `maxDelay` および `2_147_483_647` ms まで尊重）、タイマー境界を `RangeError` で検証し、オブザーバー例外を分離し、ハーフオープンプローブをフェンス保護します |
| `QueryBuilder` | 流暢な（Fluent）クエリ設定：オプションのスナップショット取得と、リトライまたは `.background(interval)` 更新用の `methodInput` クローン作成、`.optimistic()` + `.background()` の拒否、`.dedupe(intentId)` のトランスポート / キャッシュスコープ / サービス / メソッド / インテント / 楽観的状態へのスコープ設定（キャッシュキーのみによる楽観的書き込みの重複排除は行わない）、および成功時の `.invalidateOn(tags)` 適用 |
| `ConfigurableProxy` | エグゼキューターをラップする流暢な（Fluent）リクエスト設定 |
| `IHttpRequestExecutor` | 設定済みリクエストを実行するためのアダプターコントラクト |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | アダプター間で共有されるリクエスト型 |
| `HttpCoreLogger` | 最小限のロギングコントラクト |

関連する型には、`CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions`、および `QueryOptions` が含まれます。このエントリポイントは `RequestBatcher` をエクスポートしません。

エグゼキューターを実装する場合を除き、[ブラウザークライアントの HTTP インターフェース](../frontend/netron/browser.md)の使用を優先してください。キャッシュの無効化、キャンセル、および破棄の所有権を明確に定義してください。副作用を伴うリクエストのリトライは、操作のべき等性コントラクトで許可されている場合にのみ行ってください。

## サーバーとクライアントの計画的なアップグレード {#upgrade-server-and-client-deliberately}

アプリケーションの依存関係を固定し、ロックファイルを保持してください。意図したコントラクトに対してコンパイルしたうえで、実際の呼び出しとエラーの往復（ラウンドトリップ）を検証してください。サーバーを再ビルドしても、すでにデプロイ済みのクライアントが新しいコントラクトを自動的に取得することはありません。[互換性](./compatibility.md)および[シリアライゼーション](../titan/netron/serialization.md)を参照してください。
