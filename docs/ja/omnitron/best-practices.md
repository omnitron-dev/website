---
sidebar_position: 12
id: "ja/omnitron/best-practices"
slug: "/ja/docs/omnitron/best-practices"
title: "本番運用のベストプラクティス"
description: "実際のマルチアプリ Omnitron デプロイで実証されたパターン集です。"
locale: "ja"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# 本番運用のベストプラクティス {#production-best-practices}

実際に動作するマルチアプリ構成の Omnitron エコシステムは、「Hello World」レベルの `defineSystem` とは大きく異なります。このページでは、複数のアプリを連携させて運用する際に浮かび上がるパターンをまとめています。共有認証、順序付き起動、カスタムインフラ、グレースフルシャットダウンの順序制御、ゲートウェイ統合、そして「とりあえず起動する」と「安定して稼働し続ける」を分ける数々の実践的な判断指針を取り上げます。

すべての例では汎用的なプレースホルダー名（`auth`、`ledger`、`media`、`realtime`、`analytics`）を使用しています。実際のドメインに合わせて適切な名前に置き換えてください。

## 5 アプリのファンアウト構成 {#the-five-app-fan-out}

本番環境でよく見られる構成は、**1 つのアプリが ID 管理を担い**、**N 個の専門アプリが共有 JWT を介してそのアプリへ認証を委譲する**形です。各専門アプリはそれぞれ独自のデータプレーン（データベース、キュー、ブロックチェーンデーモン、オブジェクトストア、WebSocket など）を所有しつつ、中央の認証アプリを信頼します。

```mermaid
flowchart LR
  Client[Browser / mobile]
  Gateway[OpenResty<br/>gateway]
  Auth[App: auth<br/>identity, sessions, RBAC]
  Ledger[App: ledger<br/>payments + bookkeeping]
  Media[App: media<br/>object storage + transforms]
  Realtime[App: realtime<br/>websockets + presence]
  Analytics[App: analytics<br/>market data + aggregates]
  Redis[(Redis<br/>session registry)]
  PG[(Postgres<br/>per-app schemas)]

  Client --> Gateway
  Gateway --> Auth
  Gateway --> Ledger
  Gateway --> Media
  Gateway --> Realtime
  Gateway --> Analytics

  Auth -- writes sessions --> Redis
  Ledger -- reads sessions --> Redis
  Media -- reads sessions --> Redis
  Realtime -- reads sessions --> Redis
  Analytics -- reads sessions --> Redis

  Auth --> PG
  Ledger --> PG
  Media --> PG
  Realtime --> PG
  Analytics --> PG
```

この構成の特徴は次のとおりです。

- **単一の署名鍵**、単一の JWT フォーマット — `auth` が発行し、他のすべてのアプリが検証します。
- **セッション失効が即時に反映** — すべてのバックエンドが呼び出しごとに Redis のセッションレジストリを確認するためです。
- **各専門アプリを独立してスケール可能** — アップロードのトラフィックが急増したときは `media` だけに CPU リソースを追加すれば済みます。
- **認証アプリは `critical: true`** — 他のアプリは通常そう設定しません。

この構成における最小限の `omnitron.config.ts` は次のようになります。

```typescript
export default defineEcosystem({
  project: 'platform',
  infrastructure: {
    services: {
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
    // postgres / redis / minio are auto-provisioned from app requirements
  },
  apps: [
    { name: 'auth',      bootstrap: './apps/auth/dist/bootstrap.js',      critical: true,
      watch: { directory: './apps/auth' } },
    { name: 'media',     bootstrap: './apps/media/dist/bootstrap.js',     dependsOn: ['auth'],
      startupTimeout: 90_000,  watch: { directory: './apps/media' } },
    { name: 'analytics', bootstrap: './apps/analytics/dist/bootstrap.js',
      watch: { directory: './apps/analytics' } },
    { name: 'ledger',    bootstrap: './apps/ledger/dist/bootstrap.js',    dependsOn: ['auth'],
      startupTimeout: 120_000, watch: { directory: './apps/ledger' } },
    { name: 'realtime',  bootstrap: './apps/realtime/dist/bootstrap.js',  dependsOn: ['auth'],
      watch: { directory: './apps/realtime' } },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
  monitoring: { healthCheck: { interval: 15_000, timeout: 5_000 },
                metrics: { interval: 5_000, retention: 3_600 } },
  logging:    { level: 'info', maxSize: '50mb', maxFiles: 10, compress: true },
});
```

## アプリ間での共有認証 {#shared-authentication-across-apps}

各ブートストラップごとにトークン、セッション、ロール検証を個別実装するのではなく、[shared-session プリセット](../titan/modules/shared-session.md)を使用してください。共有ワークスペースアダプターがアプリケーションの発行者（issuer）、ロール階層、および正規セッションオーソリティ（canonical session authority）を接続します。オーソリティはアカウントスキーマを所有し、単一の一貫したデータベーススナップショット内で現在の権限（grants）を読み取ります。他のバックエンドは、`sessions.resolve` に制限されたサービスクレデンシャルを用いて Netron 経由でオーソリティを呼び出します。

```ts
import { createSharedSessionAuthManager }
  from '@omnitron-dev/titan-auth/preset/shared-session';
import { withAuthRLSContext, type AuthContext }
  from '@omnitron-dev/titan/netron/auth';

app.netron.configureAuth(createSharedSessionAuthManager({
  logger, jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookupCurrentSessionAndGrants,
  roleExpander: applicationRoles.expandRoleSet,
}));

// Pass to the application's invocationWrapper option.
const invocationWrapper = (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
  const auth = metadata.get('authContext') as AuthContext | undefined;
  // Anonymous calls receive an empty frame instead of inheriting outer authority.
  return withAuthRLSContext(auth ?? { userId: '', roles: [], permissions: [] }, fn);
};
```

オーソリティクライアントにはデッドラインとライフサイクルのクリーンアップを設定してください。コンシューマーより先にエンドポイントをデプロイし、高可用性のために冗長化されたオーナーを用意します。オーソリティへの問い合わせが失敗した場合は保護対象のトラフィックを 503 で拒否し、キャッシュ済みの権限によって障害が権限バイパスにつながらないようにする必要があります。署名キャッシュはライブセッションチェックとは独立して維持されます。

### トークンバインディング（`cnf.fp`） {#token-binding-cnffp}

`cnfHmacSecret` を使用すると、アクセストークンをアクティブなリフレッシュトークン ID にバインドできます。正規アダプターはセッションと同じスナップショットからその ID を返します。ID が消失または変更された場合、以前の確認（confirmation）は拒否されます。レジストリ互換モードではリフレッシュトークン ID を持たないレガシーエントリに対してこの保証を提供できず、プリセット自体がレジストリエントリを書き換えることもありません。

## `dependsOn` による順序付き起動 {#ordered-startup-with-dependson}

起動前に認証アプリのウォームアップ完了を必要とする専門アプリでは次のように設定します。

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

オーケストレーターは、あるアプリを起動する前にその `dependsOn[]` に含まれるすべてのアプリがヘルシーと報告するまで待機します。シャットダウン時には自動的に逆順で停止します。

## アプリごとの `startupTimeout` のチューニング {#tuning-startuptimeout-per-app}

デフォルトの起動タイムアウト 30 秒はほとんどのアプリで十分です。重いリソースの初期化を行うアプリにはより長い時間が必要です。

| アプリのプロファイル | 典型的な `startupTimeout` |
| ----------- | ----------------------- |
| 通常の HTTP サービス | 30 000（デフォルト） |
| 画像プロセッサのウォームアップ + S3 接続 | 90 000 |
| ブロックチェーンウォレットの RPC 接続チェック + ブートストラップ | 120 000 |
| ハードウェア暗号プロバイダーのウォームアップ | 300 000 |

アプリごとに `IEcosystemAppEntry.startupTimeout` で設定します。アプリが準備完了を報告せずにタイムアウトに達した場合、スーパーバイザーは起動失敗とみなし、再起動ポリシーを適用します。

## アプリ内のワーカープロセス {#worker-processes-within-an-app}

`defineSystem` を使うと、同じアプリ内の別プロセスとしてワーカーをファンアウトできます。

```typescript
export default defineSystem({
  name: 'media',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      critical: true,
      transports: { http: { port: 3002 } },
      topology: { access: ['ImageTransformWorker'] },   // ← consumes sibling
    },
    {
      name: 'image-transform',
      module: './workers/image-transform.module.js',
      critical: false,            // worker pool — don't kill the app if it dies
      startupTimeout: 30_000,
      health: { enabled: true, interval: 30_000 },
      topology: { expose: true }, // ← exposes ImageTransformWorker @Service
    },
    {
      name: 'thumbnail-generator',
      module: './workers/thumbnail.module.js',
      critical: false,
      health: { enabled: false }, // burst worker — no need for health probe
    },
  ],
});
```

このパターンの構成は次のとおりです。
- **http** プロセスは公開 API を提供し、CPU バウンドな処理でイベントループをブロックしません。
- **image-transform** プロセスは `@Service` 経由で `ImageTransformWorker` を公開し、http は `topology.access` 経由でこれを利用します。
- **thumbnail-generator** はファイア・アンド・フォーゲットのワーカーとして動作し、重要度は低く、ヘルスプローブのオーバーヘッドもありません。

結果として、CPU バウンドな処理はリクエストのイベントループから切り離され、ワーカープールを再起動しても HTTP サーフェスが停止することはありません。

## シャットダウン優先度 {#shutdown-priority}

デーモンがアプリをシャットダウンする際、`shutdown.priority` の数値が小さいものから先に停止し、大きいものは後から停止します。これを利用して依存関係の順序どおりにドレインできます。

```typescript
// apps/auth/src/bootstrap.ts
shutdown: { priority: 0, timeout: 10_000, drainConnections: true },

// apps/ledger/src/bootstrap.ts — should outlive auth on shutdown so
// in-flight transactions can complete before sessions become invalid
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },

// apps/realtime/src/bootstrap.ts — must shut first to send
// disconnect frames to clients
shutdown: { priority: -10, timeout: 5_000, drainConnections: true },
```

経験則として、他のアプリに*依存している*アプリを**先に**停止させるべきです。

## `networkMode` バリアントを用いたカスタムインフラ {#custom-infrastructure-with-networkmode-variants}

プリセットでカバーされていないサービス（検索エンジン、ブロックチェーンデーモン、カスタムキューブローカーなど）がアプリに必要な場合は、アプリの `config/default.json` 内の `omnitron.infrastructure` に宣言します。

```jsonc
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "infrastructure": {
      "search": {
        "description": "Search engine for full-text indexing",
        "type": "daemon",
        "version": ">=8.10.0",
        "networkMode": "single-node",
        "ports": { "http": 9200, "transport": 9300 },
        "env": {
          "SEARCH_URL":      "http://${host}:${port:http}",
          "SEARCH_API_KEY":  "${secret:search_api_key}"
        },
        "secrets": {
          "search_api_key": { "secret": "search_api_key" }
        },
        "healthCheck": {
          "type": "command",
          "target": "curl -sf http://localhost:9200/_cluster/health",
          "interval": "30s", "timeout": "10s", "retries": 5, "startPeriod": "60s"
        },
        "startupTimeout": 120000,
        "docker": {
          "image": "elasticsearch:8.11.0",
          "environment": { "discovery.type": "single-node" },
          "resources": { "memory": "1G" },
          "variants": {
            "cluster": {
              "environment": { "cluster.name": "platform-search" },
              "resources":   { "memory": "4G", "memoryReservation": "2G" }
            }
          }
        },
        "bareMetal": {
          "systemdUnit": "elasticsearch",
          "dataDir": "/var/lib/elasticsearch",
          "user": "elasticsearch",
          "validateCommand": "elasticsearch --version"
        }
      }
    }
  }
}
```

これにより以下が実現します。
- 開発 / テスト用スタックでは Docker コンテナが自動的に起動します。
- 本番スタックでは `bareMetal` ブロック + スタックごとのオーバーライドによってベアメタルサービスを参照します。
- アプリは起動時にリテラルな `SEARCH_URL=http://localhost:9200` と復号済みの `SEARCH_API_KEY=<decrypted>` を受け取ります。
- スタックが `networkMode: 'cluster'` を宣言している場合、Docker 設定がそれに切り替わります。

## Redis：1 つのクライアント構成と複数の論理データベース {#redis-one-client-many-logical-databases}

複数の Redis コンテナを立ち上げるのは避けてください。1 つのインスタンスを使い、用途ごとに名前付きクライアントを分けます。

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

アプリ設定でクライアントごとの DB を設定します。

```jsonc
{
  "redis": {
    "clients": {
      "sessions":  { "db": 0 },
      "cache":     { "db": 1 },
      "queue":     { "db": 2 },
      "ratelimit": { "db": 3 },
      "locks":     { "db": 4 }
    }
  }
}
```

ファンアウト構成において `sessions` は意図的にすべてのバックエンド間で共有されており、すべてのアプリが DB 0 からセッションを読み取って検証します。

→ 推奨される DB の分割方法については、[titan-redis module-map](../titan/modules/module-map.mdx#where-redis-sits) にも記載されています。

## アプリごとの HTTP トランスポートチューニング {#per-app-http-transport-tuning}

ユースケースに応じてプロセスごとに HTTP トランスポートを調整します。

```typescript
// Auth — short connections, fast turnaround
transports: { http: {
  port: 3001, host: '0.0.0.0', cors: true,
  requestTimeout: 30_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
}}

// Media — big uploads, long sessions
transports: { http: {
  port: 3002, host: '0.0.0.0', cors: true,
  requestTimeout: 300_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
  maxRequestSize: '10gb',
}}

// Realtime — HTTP for RPC + WebSocket for live
transports: {
  http:      { port: 3005, host: '0.0.0.0', cors: true,
               requestTimeout: 120_000, keepAliveTimeout: 65_000, headersTimeout: 70_000 },
  websocket: { port: 3006, host: '0.0.0.0', path: '/ws',
               keepAlive: { interval: 30_000, timeout: 10_000 } },
}
```

headers-timeout > keep-alive-timeout > request-timeout という順序にするのが一般的です。Node のデフォルトに頼るよりも、すべて明示的に設定する方が信頼性が高まります。

## RPC と併設するカスタム HTTP ルート {#custom-http-routes-alongside-rpc}

非 RPC エンドポイント（オブジェクト配信、ファイルストリーミング、画像変換、Webhook）を RPC サーフェスと同じ場所に配置します。

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: { http: { port: 3002, host: '0.0.0.0' } },
  customRoutes: [
    {
      method: 'GET',
      pattern: '/render/image/*',
      handler: async (req: Request): Promise<Response | null> => {
        const url = new URL(req.url);
        if (!url.pathname.startsWith('/render/image/')) return null;
        // Resolve bucket from path; verify auth; transform; serve.
        // Use the SAME services available via Netron (objectService, transformService)
        // so policy is identical across the RPC + REST surfaces.
        // ...
      },
    },
    {
      method: 'POST',
      pattern: '/webhooks/payment-provider',
      handler: async (req) => verifyAndRoute(req),
    },
  ],
}]
```

**セキュリティ上の落とし穴**: カスタムルートが RPC サーフェスで強制しているチェックをバイパスしてしまうと、アクセス階層が二重になってしまいます。上記のルートでも、RPC パスが使うのと同じ `assertAccess('read')` ゲートを必ず呼び出す必要があります。RPC レイヤーが「普段処理してくれているから」といって、カスタムルートで認証を省略しないでください。

## ホットリロード可能なランタイム設定 {#hot-reloadable-runtime-settings}

再起動なしで変更したい設定（手数料率、フィーチャーフラグ、ビジネスルールなど）はデータベースに保存し、起動時に読み込みます。

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring above ...

    // Apply persisted runtime settings
    const settingsService = await app.container.resolveAsync(RUNTIME_SETTINGS_SERVICE_TOKEN);
    if (settingsService && typeof settingsService.loadAndApply === 'function') {
      await settingsService.loadAndApply();
    }
  },
}
```

別の管理用 RPC メソッドが `setAndReload(key, value)` を呼び出して実行時に更新し、プロセス内のサブスクライバーは `titan-events` 経由で通知を受け取ります。

このパターンは**ビジネスロジックの設定**向けであり、接続文字列向けではありません。接続文字列は引き続き静的設定に置くべきです。

## 重いサービスのイーガーローディング {#eager-loading-heavy-services}

一部のサービス（ブロックチェーン RPC クライアント、暗号化プロバイダー、機械学習モデルローダー）は初期化に数秒かかります。遅延解決にすると、起動後の最初のリクエストがその完了を待ってハングしてしまいます。`afterCreate` でこれらをイーガーロードしてください。

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring ...

    // Eagerly resolve to fire @PostConstruct initializers
    try {
      logger.info('eagerly resolving wallet providers');
      await app.container.resolveAsync(WALLET_PROVIDER_A_TOKEN);
      await app.container.resolveAsync(WALLET_PROVIDER_B_TOKEN);
      logger.info('wallet providers warm');
    } catch (err) {
      logger.warn({ err }, 'could not eagerly resolve wallet providers');
    }
  },
}
```

これを行わないと、スーパーバイザーはアプリを「ready」と報告する一方で、最初のユーザーリクエストがクリティカルパス上でコールドスタートのコストを支払うことになってしまいます。

## Redis のメンテナンスモードフラグを使ったリバースプロキシ {#reverse-proxy-with-maintenance-mode-flag-in-redis}

すべてのアプリの前段に配置し、再起動なしでメンテナンスモードへ切り替えられるゲートウェイ構成です。

```nginx
# infra/nginx/nginx.conf
worker_processes auto;

env REDIS_HOST;
env REDIS_PORT;
env REDIS_PASSWORD;

http {
  lua_package_path "/etc/nginx/lua/?.lua;;";
  lua_shared_dict maintenance_cache 1m;

  upstream auth_backend     { server ${UPSTREAM_AUTH_HOST}:${UPSTREAM_AUTH_PORT}; }
  upstream media_backend    { server ${UPSTREAM_MEDIA_HOST}:${UPSTREAM_MEDIA_PORT}; }
  upstream ledger_backend   { server ${UPSTREAM_LEDGER_HOST}:${UPSTREAM_LEDGER_PORT}; }
  upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
  upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

  server {
    listen 8080;
    access_by_lua_file /etc/nginx/lua/maintenance_check.lua;

    location /api/auth/     { proxy_pass http://auth_backend; }
    location /api/media/    { proxy_pass http://media_backend; }
    location /api/ledger/   { proxy_pass http://ledger_backend; }
    location /api/realtime/ { proxy_pass http://realtime_backend; }
    location /ws/           {
      proxy_pass http://realtime_ws;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
  }
}
```

`maintenance_check.lua` は Redis からフラグを読み取り、設定されていれば `maintenance.html` を返します。運用担当者は Redis コマンド 1 つでフラグを切り替えられ、デーモンの再起動も DNS の変更もロードバランサーの再構成も不要です。

```lua
-- infra/nginx/lua/maintenance_check.lua
local cache = ngx.shared.maintenance_cache
local cached = cache:get("flag")
if cached == nil then
  local redis = require("resty.redis")
  local r = redis:new()
  r:set_timeout(50)
  if r:connect(os.getenv("REDIS_HOST"), os.getenv("REDIS_PORT")) == 1 then
    if os.getenv("REDIS_PASSWORD") then r:auth(os.getenv("REDIS_PASSWORD")) end
    local v = r:get("platform:maintenance")
    cached = (v == "1") and "1" or "0"
    cache:set("flag", cached, 1)   -- 1s TTL; minimal Redis chatter
  else
    cached = "0"   -- fail-open
  end
end
if cached == "1" then
  ngx.status = 503
  ngx.header.content_type = "text/html"
  ngx.say(io.open("/etc/nginx/maintenance.html"):read("*all"))
  ngx.exit(503)
end
```

`infrastructure.services` 配下に OpenResty ゲートウェイをプリセットとして構成します。

```typescript
infrastructure: {
  services: {
    gateway: {
      preset: 'openresty',
      config: { configDir: './infra/nginx' },
      ports:  { http: 8080 },
    },
  },
}
```

## 運用コンソール向け Tor Hidden Service {#tor-hidden-service-for-operator-console}

機密性の高い運用向けサーフェス（Web アプリ、管理ポータルなど）は `.onion` アドレス経由で公開することで、DNS、SNI、パブリック TLS 終端の管理を不要にできます。

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
}
```

`.onion` アドレスは永続ボリューム内の鍵から導出されます。ブートストラップ後に `omnitron tor` を実行するとアドレスが表示されます。

これは分散チーム向けのコントロールプレーンの利便性向上策であり、適切な RBAC の代替にはなりません。多層防御（Defense in depth）を徹底してください。

## RLS コンテキストの伝播 {#rls-context-propagation}

ファンアウト構成内のすべてのアプリで同じ認証ラッパーを使用します。

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

このラッパーは各呼び出しの前に Netron の `authContext` を kysera の RLS スコープへマッピングするため、データベース内の行レベルポリシー（RLS）は正しい `app.user_id` / `app.is_system` / `app.tenant_id` セッション変数を参照できます。

認証アプリ自身もこのラッパーを使用します。`user_sessions` や `refresh_tokens` に対する自身のクエリも同様に RLS の恩恵を受けます。

## 環境変数によるオーバーライドを備えたアプリごとの設定 {#per-app-config-with-env-override}

ほぼすべてのアプリで、2 つのソースを組み合わせたパターンが有効です。

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

`config/default.json` にはデフォルト値、ビジネスルール、宣言的なインフラ定義を記述します。シークレット、環境ごとのトグル、およびコミット済みファイルに含めてはならない値は環境変数でオーバーライドします。

プレフィックスが重要です。`media` には `MEDIA_`、`ledger` には `LEDGER_` のように分けることで、アプリ間の環境変数の衝突を防ぎます。

## 再起動ポリシー — `critical` の使用は最小限に {#restart-policies--be-sparing-with-critical}

`critical: true` は「このアプリが `maxRestarts` を超えてクラッシュした場合、デーモン全体を終了する」という意味です。この設定は、それが失われると他のすべてが機能しなくなる**1 つだけ**のアプリに限定してください。

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

すべてを critical に設定してしまうと、たった 1 つのバグで正常に動いていたアプリも含めてデーモン全体が停止してしまいます。

## ワーカー：`critical: false` + ヘルスチェックのチューニング {#workers-critical-false--health-check-tuning}

ワーカーサブプロセス（`captcha-generator`、`notification-worker`、`deposit-worker`）にはそれぞれ異なるヘルスチェック要件があります。

| ワーカー種別 | `critical` | `health.enabled` | 理由 |
| ----------- | :--------: | :--------------: | ------ |
| バースト / ファイア・アンド・フォーゲット | `false` | `false` | プローブすべき外部サーフェスがなく、スーパーバイザーの再起動で十分なため |
| 定常コンシューマー（キューワーカー） | `false` | `true` (60 s) | サイレントな停止を検知し、障害時に再起動するため |
| クリティカルパイプライン（入金、決済） | `false` | `true` (30 s) | より短い間隔のプローブで迅速に復旧させるため |

ワーカーごとのヘルスプローブはワーカープロセス内で実行されるため、信頼できるヘルスシグナルを持たないワーカーでは `health.enabled: false` に設定してプローブのオーバーヘッドを削減してください。

## 監視 + スーパービジョンのベースライン {#monitoring--supervision-baseline}

約 90% のデプロイ環境には次のスーパービジョン設定ブロックが適しています。

```typescript
supervision: {
  strategy:    'one_for_one',
  maxRestarts: 5,
  window:      60_000,
  backoff:     { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
},
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000,  retention: 3_600 },
},
logging: {
  level:    'info',
  maxSize:  '50mb',
  maxFiles: 10,
  compress: true,
},
```

ここを基準に調整してください。
- **`maxRestarts: 5 / 60s`** はほとんどの環境で適切です。ノイズの多いワークロードでは増やし、クラッシュしやすい開発環境では減らします。
- **`backoff.max: 30_000`** は再起動遅延の上限を 30 秒に抑えます。これ以上長く待っても効果はありません（根本原因が一過性ではないためです）。
- **`healthCheck.interval: 15_000`** — 15 秒ごとにチェックします。より高速なフェイルオーバーが必要な場合は短くしますが、その分主に RPC のオーバーヘッドが増えます。
- **`logging.maxSize: '50mb' × maxFiles: 10`** = アプリごとに 500 MB のログ保持容量になります。ディスク予算に応じて調整してください。

## 予期せぬ挙動のない開発モード {#dev-mode-without-surprises}

開発体験を向上させるための設定は次のとおりです。

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

これはアプリレベルで設定し、`omnitron up` によって読み込まれます（`omnitron up` はデフォルトで開発スタックのファイルを監視します。無効にする場合は `--no-watch` を指定してください）。さらに、エコシステムレベルでは HMR のためにアプリごとに `watch: { directory: './apps/X' }` を指定します。

`node_modules`、`dist`、テスト出力ディレクトリは監視対象にしないでください。ファイルウォッチャーのデフォルト除外設定で一般的なものはカバーされていますが、必要に応じて `watch.ignore` を拡張してください。

## スケール時の構成イメージ {#what-this-looks-like-at-scale}

5つのアプリ + ゲートウェイ1つ + Postgres + Redis + S3互換ストレージ + カスタムブロックチェーンデーモン1つ = 単一ノード上でおよそ12個の監視対象プロセスとなります。デーモンのメモリ使用量は約50 MB未満に抑えられ、各アプリは読み込む内容に応じてそれぞれ約50〜150 MBを使用します。運用時のメモリ目安は次のとおりです。

| メモリ予算 | 稼働内容 |
| ------------- | --------- |
| 1 GB | デーモン + 軽量アプリ3〜4個（開発用VM） |
| 4 GB | デーモン + アプリ5個 + Postgres + Redis（単一ノードの開発機） |
| 8 GB | 上記すべて + S3互換ストレージ + ブロックチェーンデーモン |
| 16 GB+ | 本番相当の単一ノードテスト環境 |

CPU：各アプリのアイドル時はほぼゼロで、負荷に応じてスパイクします。高トラフィック時に最もCPUを消費するのは、通常ゲートウェイ（Lua + nginx）です。

## このファンアウト構成が適さない場合 {#when-this-fan-out-shape-is-wrong}

- **シングルテナントかつ単一の関心事である場合。** 分割すること自体を目的に分割しないでください。複数の `IProcessEntry` プロセスを持つ1つのアプリとして構成するほうがすっきりすることが多いです。
- **共有のアイデンティティドメインがない場合。** サービス間で認証ドメインが本質的に異なる場合は、完全に分離してください（別々のデーモン、データベース、Redisインスタンスを使用します）。
- **厳格な分離要件がある場合。** 「テナントAのデータとテナントBのデータを決して隣接させてはならない」というコンプライアンス要件がある場合は、1つの共有デプロイよりもテナントごとのデプロイのほうが適していることがあります。
- **100ms未満のコールドデプロイが必要な場合。** マルチアプリ構成の起動にはより時間がかかります。単一バイナリのほうが有利な場合があります。

## 関連項目 {#see-also}

- [設定](./configuration.md) — 上記で使用されているすべてのフィールド
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` と `IServiceRequirement` の詳細
- [クラスター + フリート](./cluster.md) — 単一ノードの規模を超えた場合
- [オブザーバビリティ](./observability.md) — 監視のベースライン
- [アーキテクチャ](./architecture.md) — 各コンポーネントの配置
