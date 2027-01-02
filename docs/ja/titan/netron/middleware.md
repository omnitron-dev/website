---
sidebar_position: 3
id: "ja/titan/netron/middleware"
slug: "/ja/docs/titan/netron/middleware"
title: "RPC ミドルウェア"
description: "横断的関心事のための呼び出し単位のラッピング処理。"
locale: "ja"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# RPC ミドルウェア {#rpc-middleware}

RPC ミドルウェアは、HTTP 経由の Netron 呼び出しをラップします。サーバー側のディスパッチの前後で実行されます。認証チェック、レート制限、トレーシング、ロギング、メトリクスなど、一律に適用される横断的関心事にご使用ください。

ミドルウェアは **HTTP トランスポートの機能** です。パイプラインは `netron/transport/http/middleware/` に存在し、実際のインターフェースは `MiddlewarePipeline` クラス（`netron/transport/http/middleware/pipeline.ts` 内の `MiddlewarePipeline`）です。`INetronMiddleware` インターフェースや `netron.use()` メソッドはありません。永続的トランスポート（WebSocket / TCP / Unix）はこのパイプラインをインスタンス化**しません**。代わりに、パケットのディスパッチ時に HTTP 認証ミドルウェアと同じ呼び出し認可関数（登録済み ACL、宣言されたメソッド要件、およびオプションのデフォルト拒否）を呼び出します。呼び出しラッパーは結果の権限コンテキストを受け取ります。したがって、このページのパターンは HTTP 経由で提供する場合に適用されます。（以下で使用するトランスポート非依存の*コンテキスト*型 `NetronMiddlewareContext` は、`netron/transport/http/middleware/types.ts` の `NetronMiddlewareContext` で一度定義され、HTTP 固有の拡張によって再利用されます。）

> コンテナ解決をラップする **DI ミドルウェア** と混同しないでください。違いについては [DI ミドルウェア](../di/middleware.md) をご参照ください。

## ミドルウェア関数 {#the-middleware-function}

ミドルウェアは `handle()` を持つクラスではなく、プレーンな関数です。

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx`（`NetronMiddlewareContext`）は次のプロパティを保持します。

- `peer` — 呼び出しを処理する `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 呼び出されている対象。
- `input` — 呼び出しの入力。`result` — 戻り値（`next()` の前後で設定されます）。
- `error` — ディスパッチで例外がスローされた場合に設定されます。
- `metadata` — 呼び出しごとのデータを格納する `Map<string, unknown>`。認証コンテキストと認可ヘッダーはここに格納されます（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `signal` / `deadline` — `getCurrentInvocationContext()` と共有されるオプションの `AbortSignal` およびローカルの `performance.now()` 呼び出しデッドライン。
- `skipRemaining` — ステージの残りを短絡（スキップ）するには `true` を設定します。

HTTP 固有の `HttpMiddlewareContext` は、これを `request`、`response`、`route`、`params`、`query`、`body`、`cookies` で拡張します。

`next()` は**同じステージ内**の次のミドルウェアのみを呼び出します。`HttpServer` は `PRE_PROCESS`、`PRE_INVOKE`、メソッドディスパッチ、`POST_INVOKE`、`POST_PROCESS`、および `ERROR` をそれぞれ独立したパイプラインパスとして実行するため、`next()` がメソッドディスパッチをラップすることはありません。戻り値は `Promise<void>` です（HTTP レスポンスペイロードとして、`HttpServer` は `ctx.result` ではなく `(ctx as { output?: unknown }).output` をシリアライズします）。

## ミドルウェアの登録 {#registering-middleware}

ミドルウェアは `Netron` ではなく、HTTP サーバーの `MiddlewarePipeline`（`httpServer.globalPipeline`）に登録します。パイプラインは次のメソッドを公開しています。

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

各登録はオプションの `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）および `MiddlewareStage` を受け取ります。実際には、HTTP サーバーは独自のデフォルト（リクエスト ID、トークン抽出、`NetronAuthMiddleware`）を接続し、アプリケーションのブートストラップコードがトランスポートを構築する箇所でカスタムミドルウェアを追加します。

## ステージと実行順序 {#stages-and-order}

パイプラインは 5 つの**ステージ**（`MiddlewareStage`）で実行され、ステージ内のミドルウェアは `priority` の順（値が小さいものから先に実行、デフォルトは `100`）に並びます。

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最も早い段階です。HTTP サーバーはここにリクエスト ID とトークン抽出を登録します。
- **`PRE_INVOKE`** — メソッド実行前です。認証/認可（`NetronAuthMiddleware`）、レート制限、バリデーションをここに配置します。
- **`POST_INVOKE` / `POST_PROCESS`** — ディスパッチ後です。レスポンス整形、圧縮、ロギングを行います。
- **`ERROR`** — いずれかのステージで例外がスローされたときに実行されます。

負荷の低いチェックに低い `priority` 値を指定し、負荷の高い処理（重いパース処理の前にレート制限の参照を行うなど）よりも前に配置してください。

## カスタムミドルウェア — 計測 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan は `NetronBuiltinMiddleware` および `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）に既製のミドルウェアファクトリも同梱しています。

| 名前空間 | 既製のミドルウェアヘルパー |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（および `*Middleware` エイリアス） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## デコレーターによるメソッド単位のポリシー {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators` のメソッドデコレーター（`@Auth`、`@RateLimit`、`@Cache`）はミドルウェアクラス**ではなく**、メソッドに `reflect-metadata`（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）を付与します。

- **`@Auth`（および `@Public({ auth })`）** は、Netron の HTTP 認証ミドルウェアおよび WebSocket / TCP / Unix 上のインラインディスパッチパスによって自動的に適用されます。
- **`@omnitron-dev/titan/decorators` の `@RateLimit` と `@Cache`** は `v0.4.48` 時点ではメタデータを付与するのみであり、Netron ディスパッチャーはこれらを自動的に適用**しません**。メソッド単位のレート制限には [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) の `@RateLimit` または `@Auth({ policies })` 内の `BuiltInPolicies.rateLimit` を使用し、リスナー全体のリクエスト上限にはトランスポートサーバー上で `TransportRequestLimiter` / `options.rateLimit` を設定してください。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

認可ポリシーは `@Public` 自体にインラインで記述することもできます（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 特定のメソッドへのミドルウェアのスコープ限定 {#scoping-middleware-to-specific-methods}

`@Skip` デコレーターはありません。ミドルウェアを限定（または除外）するには、`MiddlewareConfig` の登録フィルターである `services` / `methods`（文字列リストまたは `RegExp`）および `condition` を使用します。

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

組み込みの認証ミドルウェア（`createAuthMiddleware` / `NetronAuthMiddleware`）も `skipServices` / `skipMethods` オプション（`AuthMiddlewareOptions`）を受け付けます。また、どのミドルウェアでも `ctx.skipRemaining` を設定することで同じステージの残りを短絡できます（`MiddlewarePipeline` 内の `ctx.skipRemaining` でパイプラインによって処理されます）。

## リクエストの変更 {#modifying-the-request}

`v0.4.48` では、`HttpServer.invokeMethod` が `PRE_PROCESS` および `PRE_INVOKE` の後に `message.input` を検証し、`ctx.input` を上書きしてから検証済みペイロードをサービスハンドラーに渡します。そのため、ミドルウェア内で `ctx.input` を変更してもサービスメソッドには**届きません**。リクエストごとに派生したデータをパイプラインの下流に渡すには `ctx.metadata` に格納し、RPC 引数を正規化またはトリミングするにはコントラクトに Zod の `.transform(...)` スキーマを適用するか、ハンドラー内で正規化してください。

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## レスポンスの変更 {#modifying-the-response}

レスポンスを整形するミドルウェアは `MiddlewareStage.POST_INVOKE`（または `POST_PROCESS`）に登録します。`HttpServer` は（`ctx.result` ではなく）`(ctx as { output?: unknown }).output` を HTTP レスポンスにシリアライズします。

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

レスポンスエンベロープ、バージョンの付与、機密情報のマスキングなどに有用です。

## エラーのインターセプト {#error-interception}

`PRE_INVOKE` はディスパッチ前に完了するため、`PRE_INVOKE` 内の `try { await next(); } catch` ではハンドラーがスローした例外を捕捉できません。代わりに、`HttpServer` は捕捉した `TitanError` を `ctx.error` に代入し、ロギング、メトリクス、アラート通知のために `MiddlewareStage.ERROR` を実行します（`v0.4.48` では HTTP レスポンスは引き続き元の捕捉された `TitanError` からフォーマットされるため、`MiddlewareStage.ERROR` はレスポンスボディを書き換えるのではなくエラーを観測します）。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## アンチパターン {#anti-patterns}

- **`next()` を複数回呼び出すこと。** 結果は未定義になります。チェーン内の一部のミドルウェアが 2 回実行され、クライアントが 2 つのレスポンスまたは不正なレスポンスを受け取る可能性があります。
- **条件に応じて `next()` をスキップすること。** メソッドをバイパスする場合は、戻り値を生成する必要があります。バイパスはキャッシュミドルウェア（キャッシュされた値を返す場合）には適切なパターンですが、ガードの場合は代わりにエラーをスローしてください。
- **長時間の非同期処理。** すべてのミドルウェアは呼び出し時間を延長します。ミドルウェアは高速に保つか、`next()` が返った後に非同期で実行してください（例: 非同期ロギング）。
- **グローバル変数を通じてミドルウェア間で状態を共有すること。** `ctx.metadata` を使用してください。呼び出しごとに生成され、分離されています。
