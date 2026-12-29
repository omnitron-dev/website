---
sidebar_position: 12
id: "ja/omnitron/best-practices"
slug: "/ja/docs/omnitron/best-practices"
title: "本番運用のベストプラクティス"
description: "実際のマルチアプリ Omnitron デプロイで実証されたパターンです。"
locale: "ja"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# 本番運用のベストプラクティス {#production-best-practices}

実稼働するマルチアプリ構成の Omnitron エコシステムは、「hello-world」レベルの `defineSystem` とは大きく異なります。このページでは、複数のアプリを連携させて運用する中で見えてくるパターンをまとめています。共有認証、順序付き起動、カスタムインフラストラクチャ、グレースフルシャットダウンの順序制御、ゲートウェイ統合、そして「起動する」ことと「稼働し続ける」ことを分ける数々の運用上の工夫を取り上げます。

すべての例では汎用的なプレースホルダー名（`auth`、`ledger`、`media`、`realtime`、`analytics`）を使用しています。実際のドメインに合わせて適切な名前に置き換えてください。

## 5 アプリ構成のファンアウト {#the-five-app-fan-out}

本番環境でよく見られる構成は、**1 つのアプリが ID 管理を担い**、**N 個の専門アプリが共有 JWT を介してそのアプリに認証を委譲する**という形です。各専門アプリはそれぞれ独自のデータプレーン（データベース、キュー、ブロックチェーンデーモン、オブジェクトストア、WebSocket など）を所有しつつ、中央の auth を信頼します。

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

- **1 つの署名鍵**と 1 つの JWT 形式 — auth が発行し、他のすべてのアプリが検証します。
- **セッションの失効が即座に反映されます** — 各バックエンドが呼び出しごとに Redis のセッションレジストリを確認するためです。
- **各専門アプリを独立してスケーリングできます** — アップロードトラフィックが急増したときは `media` だけに CPU を追加すれば済みます。
- **auth アプリは `critical: true` に設定します**が、他のアプリは通常そうしません。

この構成における最小限の `omnitron.config.ts` は次のとおりです。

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

## アプリ間の共有認証 {#shared-authentication-across-apps}

各ブートストラップでトークン・セッション・ロールの検証を個別に実装するのではなく、[shared-session プリセット](../titan/modules/shared-session.md)を使用してください。共有ワークスペースアダプターがアプリケーションの発行者（issuer）、ロール階層、および正規のセッション権限サーバー（authority）を接続します。この権限サーバーがアカウントスキーマを所有し、単一の一貫したデータベーススナップショットから現在の権限を読み取ります。他のバックエンドは `sessions.resolve` に制限されたサービスクレデンシャルを使い、Netron 経由で権限サーバーを呼び出します。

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

権限クライアントにはデッドラインとライフサイクルクリーンアップを設定してください。コンシューマーより先に権限サーバーのエンドポイントをデプロイし、高可用性のために冗長化されたオーナーを用意します。権限の照会に失敗した場合は保護されたトラフィックを 503 で拒否します。キャッシュされた権限によって障害が権限バイパスにつながってはなりません。署名キャッシュはライブセッションチェックとは独立したまま維持されます。

### トークンバインディング（`cnf.fp`） {#token-binding-cnffp}

`cnfHmacSecret` を使用すると、アクセストークンをアクティブなリフレッシュトークン ID にバインドできます。正規アダプターはセッションと同じスナップショットからその ID を返します。ID が消失または変更された場合、以前の確認情報は拒否されます。レジストリ互換モードでは、リフレッシュトークン ID を持たないレガシーエントリに対してこの保証を提供できず、プリセット自体がレジストリエントリを書き換えることもありません。

## `dependsOn` による順序付き起動 {#ordered-startup-with-dependson}

起動前に auth アプリがウォーム状態であることを必要とする専門アプリの設定例です。

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

オーケストレーターは、アプリの `dependsOn[]` に指定されたすべての依存先が healthy を報告するまで待機してからそのアプリを起動します。シャットダウン時にはこの順序が自動的に逆転します。

## アプリごとの `startupTimeout` の調整 {#tuning-startuptimeout-per-app}

ブートストラップモードの子プロセスの起動タイムアウトはデフォルトで 60 秒（`60_000` ms）です（従来の `script` アプリのデフォルトは 30 秒 / `30_000` ms）。重いリソースを初期化するアプリには、より長い時間が必要です。

| アプリのプロファイル | 一般的な `startupTimeout` |
| ----------- | ----------------------- |
| 通常の HTTP サービス | 60 000（ブートストラップのデフォルト、従来形式は 30 000） |
| 画像プロセッサのウォームアップ + S3 接続 | 90 000 |
| ブロックチェーンウォレット RPC 接続チェック + ブートストラップ | 120 000 |
| ハードウェア暗号プロバイダーのウォームアップ | 300 000 |

アプリごとに `IEcosystemAppEntry.startupTimeout` で設定します。アプリが ready を報告しないままタイムアウトに達すると、スーパーバイザーは起動失敗とみなし、再起動ポリシーを適用します。

## アプリ内のワーカープロセス {#worker-processes-within-an-app}

`defineSystem` を使うと、同じアプリ内でワーカーを別プロセスとしてファンアウトできます。

```typescript
export default defineSystem({
  name: 'media',
  version: '1.0.0',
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
- **image-transform** プロセスは `@Service` を介して `ImageTransformWorker` を公開し、http は `topology.access` 経由でそれを呼び出します。
- **thumbnail-generator** はファイア・アンド・フォーゲットのワーカーとして動作します — 重要度は低く、ヘルスプローブのオーバーヘッドもありません。

その結果、CPU バウンドな処理はリクエストのイベントループから切り離され、ワーカープールが再起動しても HTTP サーフェスは停止しません。

## シャットダウン優先度 {#shutdown-priority}

デーモンがアプリケーションをシャットダウンする際（`stopAll()`）、停止順序は逆向きの `dependsOn` グラフ（`resolveShutdownOrder`）のみによって決まります。つまり、他のアプリに*依存している*アプリが**最初に**停止します（`IAppDefinition.shutdown.priority` は `defineSystem()` で受け付けられデフォルト値も設定されますが、`stopAll()` では参照されません）。ドレイン順序を制御するには `omnitron.config.ts` で `dependsOn` を宣言し、アプリごとのグレースフルドレイン設定として `defineSystem` に `shutdown.timeout` / `shutdown.drainConnections` を残してください。

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

経験則として、他のアプリに*依存する*アプリはその依存先を `dependsOn` に宣言します。これにより、依存先より**後に**起動し、依存先より**先に**停止するようになります。

## `networkMode` バリアントを使ったカスタムインフラストラクチャ {#custom-infrastructure-with-networkmode-variants}

検索エンジン、ブロックチェーンデーモン、カスタムキューブローカーなど、プリセットでカバーされていないサービスをアプリが必要とする場合は、アプリの `config/default.json` の `omnitron.infrastructure` 配下に宣言します。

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

これにより次のことが実現されます。
- 開発 / テストスタックでは Docker コンテナが自動的に起動します。
- 本番スタックでは `bareMetal` ブロックとスタックごとのオーバーライドを通じてベアメタルサービスを参照します。
- アプリは起動時に `SEARCH_URL=http://localhost:9200` および `SEARCH_API_KEY=<decrypted>` をリテラル値として受け取ります。
- スタックで `networkMode: 'cluster'` が宣言されている場合は、対応する Docker 設定に切り替わります。

## Redis: 1 つのクライアントで複数の論理データベースを扱う {#redis-one-client-many-logical-databases}

複数の Redis コンテナを実行するのは避けてください。1 つのインスタンスに対して関心事ごとに名前付きクライアントを割り当てます。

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

`sessions` はファンアウトアーキテクチャ内のすべてのバックエンドで意図的に共有されており、すべてのアプリが DB 0 を参照してセッションを検証します。

→ 推奨される DB の分割方法については、[titan-redis module-map](../titan/modules/module-map.mdx#where-redis-sits) でも解説しています。

## アプリごとの HTTP トランスポート調整 {#per-app-http-transport-tuning}

ユースケースに応じてプロセス単位で HTTP トランスポートを調整します。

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

一般的には headers-timeout > keep-alive-timeout > request-timeout の大小関係にします。Node のデフォルト値に頼るよりも、すべてを明示的に設定する方が確実です。

## RPC と並置するカスタム HTTP ルート {#custom-http-routes-alongside-rpc}

非 RPC エンドポイント（オブジェクト配信、ファイルストリーミング、画像変換、Webhook など）を RPC サーフェスと同じ場所に配置します。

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

**セキュリティ上の落とし穴**: カスタムルートが RPC サーフェスで強制されているチェックをバイパスすると、アクセス制御が二重基準になってしまいます。上記のルートでは、RPC パスが使用しているのと同じ `assertAccess('read')` ゲートを必ず呼び出す必要があります。RPC レイヤーが「通常は処理してくれる」という理由でカスタムルートの認証を省略しないでください。

## ホットリロード可能なランタイム設定 {#hot-reloadable-runtime-settings}

再起動せずに変更したい設定（手数料率、フィーチャーフラグ、ビジネスルールなど）はデータベースに保存し、起動時に読み込みます。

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

別の管理用 RPC メソッドが `setAndReload(key, value)` を呼び出して実行時に値を更新し、プロセス内のサブスクライバーには `titan-events` 経由で通知されます。

このパターンは**ビジネスロジック設定**向けであり、接続文字列のためのものではありません — 接続文字列は引き続き静的設定に置きます。

## 重いサービスのイーガーローディング {#eager-loading-heavy-services}

一部のサービス（ブロックチェーン RPC クライアント、暗号化プロバイダー、機械学習モデルローダーなど）は初期化に数秒かかります。遅延解決（lazy resolution）のままだと、起動後の最初のリクエストが初期化完了を待ってハングしてしまいます。`afterCreate` で事前にイーガーロード（eager-load）してください。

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

これを行わないと、スーパーバイザー上ではアプリが「ready」と報告されても、最初のユーザーリクエストがクリティカルパス上でコールドスタートのコストを支払うことになります。

## Redis のメンテナンスモードフラグを使ったリバースプロキシ {#reverse-proxy-with-maintenance-mode-flag-in-redis}

再起動なしでメンテナンスモードに切り替えられるゲートウェイを、すべてのアプリの前面に配置します。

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
    listen 80;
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

`maintenance_check.lua` は Redis からフラグを読み取り、設定されている場合は `maintenance.html` を返します。運用担当者は Redis コマンド 1 つでフラグを切り替えられ、デーモンの再起動も DNS の変更もロードバランサーの再構成も不要です。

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

OpenResty ゲートウェイは `infrastructure.services` 配下のプリセットとして設定します。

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

## オペレーターコンソール向けの Tor Hidden Service {#tor-hidden-service-for-operator-console}

機密性の高いオペレーター向けサーフェス（Web アプリや管理ポータルなど）は `.onion` アドレス経由で公開できます。これにより、DNS、SNI、パブリック TLS 終端の管理が不要になります。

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

`.onion` アドレスは永続ボリューム内の鍵から導出されます。ブートストラップ後に `omnitron tor` で確認できます。

これは分散チーム向けのコントロールプレーン上の利便性機能であり、適切な RBAC の代替ではありません。多層防御を徹底してください。

## RLS コンテキストの伝播 {#rls-context-propagation}

ファンアウト構成のすべてのアプリは、同じ認証ラッパーを持ちます。

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

このラッパーは各呼び出しの前に Netron の `authContext` を kysera の RLS スコープへマッピングします。これにより、データベースの行レベルポリシーが正しい `app.user_id` / `app.is_system` / `app.tenant_id` セッション変数を参照できるようになります。

auth アプリ自身もこのラッパーを使用します — `user_sessions` や `refresh_tokens` に対するクエリでも、同様に RLS の恩恵を受けられます。

## 環境変数によるオーバーライドを備えたアプリごとの設定 {#per-app-config-with-env-override}

ほとんどのアプリでは 2 ソース構成のパターンが有効です。

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

`config/default.json` にはデフォルト値、ビジネスルール、宣言的なインフラストラクチャ定義を記述します。環境変数はこれらを上書きする用途に使い、シークレット、環境ごとのトグル、およびコミット対象ファイルに含めてはならない値を設定します。

プレフィックスが重要です。media には `MEDIA_`、ledger には `LEDGER_` のように分けることで、アプリ間での環境変数の衝突を防ぎます。

## 再起動ポリシー — `critical` の指定は最小限に {#restart-policies--be-sparing-with-critical}

`critical: true` は「このアプリが `maxRestarts` を超えてクラッシュした場合、デーモン全体を停止する」ことを意味します。それが欠けると他のアプリも機能しなくなる**唯一の**アプリにのみ限定して使用してください。

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

すべてを critical に指定してしまうと、たった 1 つのバグでデーモン全体が停止し、正常に動作していたアプリまで巻き込まれてしまいます。

## ワーカー: `critical: false` とヘルスチェックの調整 {#workers-critical-false--health-check-tuning}

ワーカーサブプロセス（`captcha-generator`、`notification-worker`、`deposit-worker`）にはそれぞれ異なるヘルスチェック要件があります。

| ワーカーの種類 | `critical` | `health.enabled` | 理由 |
| ----------- | :--------: | :--------------: | ------ |
| バースト / ファイア・アンド・フォーゲット | `false` | `false` | プローブ対象の外部サーフェスがなく、スーパーバイザーによる再起動で十分なため |
| 定常コンシューマー（キューワーカー） | `false` | `true` (60 s) | サイレントな停止を検知し、障害時に再起動するため |
| 重要パイプライン（入金、決済など） | `false` | `true` (30 s) | より短い間隔でのプローブと迅速な復旧のため |

ワーカーごとのヘルスプローブはワーカープロセス内で実行されるため、信頼できるヘルスシグナルを持たないワーカーでは `health.enabled: false` を設定してプローブのオーバーヘッドを削減してください。

## 監視とスーパービジョンのベースライン {#monitoring--supervision-baseline}

約 90% のデプロイには、次の同じスーパービジョンブロックが適合します。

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

ここから次のように調整します。
- **`maxRestarts: 5 / 60s`** はほとんどのケースで適切です。不安定なワークロードでは引き上げ、クラッシュが起きやすい開発環境では引き下げます。
- **`backoff.max: 30_000`** は再起動の遅延を最大 30 秒に制限します — これ以上長く待っても効果はなく、根本原因は一時的な問題ではありません。
- **`healthCheck.interval: 15_000`** — 15 秒ごとのチェックです。より高速なフェイルオーバーが必要な場合は短縮しますが、主なコストは RPC オーバーヘッドになります。
- **`logging.maxSize: '50mb' × maxFiles: 10`** = アプリあたり 500 MB のログ保持量です。ディスク容量の予算に応じて調整してください。

## 想定外の挙動を防ぐ開発モード {#dev-mode-without-surprises}

ローカル開発中に詳細なログを出力するには、`omnitron.config.ts` で `stacks.dev.settings.logLevel` を設定します（またはアプリの `defineSystem` 内で `observability: { logging: { level: 'debug' } }` を設定します — `IAppDefinition` や `IEcosystemAppEntry` には `dev: { logLevel, sourceMaps }` ブロックはありません）。

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

これはアプリレベルで設定し、`omnitron up` によって読み込まれます（デフォルトで開発スタックのファイルを監視します。無効にするには `--no-watch` を指定してください）。さらに、HMR 用にエコシステムレベルでアプリごとに `watch: { directory: './apps/X' }` を設定できます。

`node_modules`、`dist`、または任意のテスト出力ディレクトリは監視対象にしないでください。ファイルウォッチャーのデフォルトの除外設定で一般的なものはカバーされていますが、必要に応じて `watch.ignore` を拡張してください。

## スケール時の構成イメージ {#what-this-looks-like-at-scale}

5 つのアプリ + 1 つのゲートウェイ + Postgres + Redis + S3 互換ストレージ + 1 つのカスタムブロックチェーンデーモンという構成では、単一ノード上でおよそ 12 個の監視対象プロセスが稼働します。デーモン自体のメモリ使用量は約 50 MB 未満に抑えられ、各アプリは読み込む内容に応じて約 50〜150 MB を消費します。運用時のメモリ目安は次のとおりです。

| メモリ容量 | 稼働する構成 |
| ------------- | --------- |
| 1 GB | デーモン + 軽量アプリ 3〜4 個（開発用 VM） |
| 4 GB | デーモン + アプリ 5 個 + Postgres + Redis（単一ノード開発環境） |
| 8 GB | 上記すべて + S3 互換ストレージ + ブロックチェーンデーモン |
| 16 GB+ | 本番相当の単一ノードテスト環境 |

CPU について、各アプリはアイドル時にはほぼゼロで推移し、負荷に応じてスパイクします。通常、高トラフィック下で最も CPU を消費するのはゲートウェイ（Lua + nginx）です。

## このファンアウト構成が適さないケース {#when-this-fan-out-shape-is-wrong}

- **単一テナント・単一関心事の場合。** 分割すること自体を目的に分割しないでください。複数の `IProcessEntry` プロセスを持つ 1 つのアプリにした方がシンプルな場合が多くあります。
- **共有の ID ドメインがない場合。** 認証ドメインがサービスごとに本質的に異なる場合は、完全に分離してください（デーモン / データベース / Redis インスタンスを個別に用意します）。
- **厳格な分離要件がある場合。** 「テナント A のデータとテナント B のデータを決して同居させない」というコンプライアンス要件がある場合は、1 つの共有デプロイよりもテナントごとのデプロイの方が適している場合があります。
- **100ms 未満のコールドデプロイが必要な場合。** マルチアプリの起動には時間がかかります。単一バイナリ構成の方が有利な場合があります。

## 関連項目 {#see-also}

- [設定](./configuration.md) — 上記で使用したすべてのフィールド
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` と `IServiceRequirement` の詳細
- [クラスターとフリート](./cluster.md) — 単一ノードの規模を超えた場合の構成
- [オブザーバビリティ](./observability.md) — 監視のベースライン
- [アーキテクチャ](./architecture.md) — 各コンポーネントの配置
