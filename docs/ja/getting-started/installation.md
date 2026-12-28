---
sidebar_position: 1
id: "ja/getting-started/installation"
slug: "/ja/docs/getting-started/installation"
title: "インストール"
description: "必要なものだけをインストールします。サーバー側の Netron は Titan に同梱されており、ブラウザー向けクライアントは別パッケージです。"
locale: "ja"
canonicalId: "getting-started/installation"
canonicalSha256: "9ab10df9e6546e83"
---

# インストール {#installation}

[プロジェクトレジストリ](./package-registry.md#project)を `https://registry.omnitron.dev/` に設定してください。このレジストリは Omnitron パッケージを配信し、サードパーティの依存関係をプロキシします。サインインなしでインストールできます。

以下のパッケージを選択するか、[クイックスタート](./quickstart.md)を実行してください。

| 用途 | パッケージ | 提供内容 |
| --- | --- | --- |
| サービスを実行する | `@omnitron-dev/titan` | HTTP、WebSocket、TCP、Unix ソケット対応のサーバー側 Netron |
| ブラウザーから呼び出す | `@omnitron-dev/netron-browser` | 任意の UI フレームワークで利用できるクライアント |
| React フックを追加する | `@omnitron-dev/netron-react` | ブラウザー向けクライアント用のプロバイダー、フック、キャッシュ統合 |
| プロセスとスタックを管理する | `@omnitron-dev/omnitron` | CLI とデーモン |

## 前提条件 {#prerequisites}

| ツール | バージョン | 理由 |
| ---- | ------- | --- |
| **Titan 用 Node.js** | 22 以上 | クイックスタートでサービスを実行します。 |
| **Omnitron 用 Node.js** | 22.x 系では 22.14 以上、23.x 系では 23.6 以上、または 24 以上 | デーモンと CLI はネイティブ Node-API 10 バインディング経由で SQLite を使用します。 |
| **pnpm** | 12.16.1 | プラットフォームチェックアウトで指定された `packageManager` の固定バージョンを使用してください。ドキュメントサイトには独自の固定バージョンがあります。クイックスタートでは npm を使用します。 |
| **TypeScript** | 7.x ネイティブコンパイラ | ソースビルドではネイティブ `tsc` を使用します。Compiler API を利用するライブラリは、固定された TypeScript 6 互換パッケージを使用します。 |
| **Bun**（任意） | 1.x | Titan アプリは Bun 上で動作しますが、Omnitron デーモンには Node が必要です |
| **Deno**（任意） | 2.x | Titan アプリは Deno 上で動作しますが、Omnitron デーモンには Node が必要です |
| **Docker**（任意） | 最新版 | `omnitron infra` のプロビジョニングに必要です |

## バックエンド — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

バックエンドフレームワークです。**Titan サービスを構築するために必要なパッケージはこれだけです。**すべてのトランスポートを含むサーバー側 Netron はすでに内蔵されています。

```bash
pnpm add @omnitron-dev/titan
```

サブパスインポート（以下のいずれも利用可能で、すべて単一の `@omnitron-dev/titan` パッケージに含まれています）：

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

ブラウザーまたは React クライアントと共有するディスクリプターの場合は、コントラクトパッケージに `@omnitron-dev/netron-protocol` を追加し、そこから `ServiceDescriptor` をインポートしてください。ディスクリプターはワイヤー名およびバージョンとサービスインターフェースを対応付けます。[サービスコントラクト](../titan/netron/services.md)

公開されている Titan のエントリーポイントには以下のものが含まれます。

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`、および `/decorators` から再エクスポートされる 9 つのデコレーター（`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`）。すべてのルートインポートでは**ありません** — `@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` などは `/decorators` にのみ存在します |
| `@omnitron-dev/titan/application` | `Application.create`、および `OnInit` / `OnStart` / `OnStop` / `OnDestroy` インターフェース |
| `@omnitron-dev/titan/lifecycle` | ライフサイクルの*基盤機構*：`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecyclePhase`。実装するインターフェースは `/application` にあります |
| `@omnitron-dev/titan/decorators` | すべてのコアデコレーター（`@Service`、`@Public`、`@Validate`、`@Memoize` など） |
| `@omnitron-dev/titan/netron` | **サーバー Netron API** — ピア、サービス、ディスクリプター |
| `@omnitron-dev/titan/netron/transport/http` | HTTP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/unix` | Unix ソケットサーバートランスポート |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP トランスポートミドルウェア（認証、レート制限など） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 検証、RLS コンテキストマッピング |
| `@omnitron-dev/titan/netron/multi-backend` | マルチバックエンドのサーバー側ルーティング |
| `@omnitron-dev/titan/nexus` | DI コンテナプリミティブ |
| `@omnitron-dev/titan/validation` | zod の再エクスポート（`z`）、`Contract` / `contract` / `ContractBuilder`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` は `/decorators` にあります |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（組み込み） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（組み込み） |
| `@omnitron-dev/titan/module/rls` | RLS デコレーター |
| `@omnitron-dev/titan/errors` | `Errors` ファクトリ + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | ランタイム診断スナップショットと検査ヘルパー |
| `@omnitron-dev/titan/types` | 公開用の型のみのエクスポート |
| `@omnitron-dev/titan/utils` | 内部ユーティリティ |
| `@omnitron-dev/titan/tracing` | OpenTelemetry スタイルのトレーシングプリミティブ |

すべてのサブパスでツリーシェイキングが機能します。本番バンドルには必要な最小限のスコープだけがインポートされます。

## オプションのバックエンドモジュール {#backend-modules-optional-14-packages}

アプリケーションが使用するモジュールをインストールし、Titan に選択したリリースとバージョンを合わせてください。たとえば、Readiness プローブを公開して時系列データを記録するアプリケーションでは、ヘルスモジュールとメトリクスモジュールをまとめてインストールできます。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan モジュールカタログ](../titan/modules)には、公開されているパッケージ、統合ポイント、および追加で必要なドライバーが一覧表示されています。

## ブラウザー向けクライアント — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**フレームワーク非依存のブラウザー向け RPC クライアントです。**バニラ JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 内のプレーン JS、Electron レンダラーなど、あらゆるフロントエンドで動作します。

```bash
pnpm add @omnitron-dev/netron-browser
```

直接使用する場合（フレームワークなし）：

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

機能一覧：

- 自動再接続機能を備えた HTTP + WebSocket トランスポート。
- ミドルウェアパイプライン（認証、リトライ、キャッシュ、サーキットブレーカー、トレーシング）。
- トークンリフレッシュとタブ間同期を備えた `AuthenticationClient`。
- マルチバックエンドルーティング用の `BackendPool`。
- stale-while-revalidate 対応の LRU キャッシュ。
- サーバーからそのままの形で往復（ラウンドトリップ）する型付きエラー。

サブパス：

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | ルート — `createClient`、`watchAuthScope`、`AuthenticationClient`、トークンストレージおよびトランスポート |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` スタンドアロン HTTP トランスポートクライアント |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` スタンドアロン WebSocket トランスポートクライアント |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェアと `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | 型付きエラー階層（`RefusalError`、`NetronError`、`TitanError`、`ErrorCode`） |
| `@omnitron-dev/netron-browser/packet` | ワイヤーパケットのエンコーダー／デコーダーおよび型 |
| `@omnitron-dev/netron-browser/types` | クライアント、認証、トランスポート、マルチバックエンドの TypeScript 型 |
| `@omnitron-dev/netron-browser/utils` | ブラウザー向けクライアントのヘルパー |

→ 完全なリファレンス：[netron-browser](../frontend/netron/browser.md)。

### このパッケージが不要な場合 {#when-youd-skip-this}

- クライアントがブラウザーではない場合。別の Titan アプリ（Node / Bun / Deno）の内部から利用する場合は、`@omnitron-dev/titan/netron` を直接使用してください — サーバー API と Node クライアント API は同じ形式を共有しています。

## React バインディング — `@omnitron-dev/netron-react`（React アプリ専用） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` 上に構築された React フック、プロバイダー、およびキャッシュ統合です。**フロントエンドで React を使用する場合に**のみ**インストールしてください。

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

`netron-react` パッケージはピア依存関係として `netron-browser` に依存するため、両方をインストールしてください。

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

提供内容：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>`（React DevTools スタイルのパネル）
- テスト用の `TestNetronProvider`

→ 完全なリファレンス：[netron-react](../frontend/netron/react.md)。

### Vue / Svelte / Solid / Angular / Lit の場合 {#for-vue--svelte--solid--angular--lit}

`@omnitron-dev/netron-browser` を直接使用してください。クライアントオブジェクトはフレームワークを問わず同一のメソッドを備えているため、各フレームワークのリアクティビティプリミティブ（例：Vue の `reactive`、Svelte ストア、Solid シグナル）でラップして利用できます。

コミュニティ製の `netron-vue` / `netron-svelte` パッケージは `netron-react` の API を完全に踏襲する可能性がありますが、それらがリリースされるまでは `netron-browser` の直接 API がどのフレームワークでも動作します。

## デザインシステム — `@omnitron-dev/prism`（任意、React 専用） {#design-system--omnitron-devprism-optional-react}

50 種類以上の MUI v9 コンポーネント、スキーマ対応フォーム、テーマを提供します。MUI v9 が React ベースであるため、**React 専用**です。

```bash
pnpm add @omnitron-dev/prism
```

→ 完全なリファレンス：[Prism](../frontend/prism)。

## ユーティリティ（任意） {#utilities-optional}

内部で使用されており、再利用も可能な 5 つのフレームワーク非依存パッケージです：

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 完全なリファレンス：[ユーティリティ](../utilities)。

## テストユーティリティ（開発専用） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

単一のソースから Node + Bun + Deno に対応するクロスランタイムのテストプリミティブです。→ [テスト](../testing)。

## スーパーバイザー（任意導入） — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

アプリケーションスーパーバイザー + CLI + Web コンソール + MCP サーバーです。**任意導入**であり、単一の Titan アプリの規模を超えた場合にのみインストールしてください — [Titan と Omnitron の比較](../foundations/titan-vs-omnitron.md)を参照してください。

プロジェクトローカルの CLI を使用する場合は、構成済みのワークスペースにパッケージをインストールしてください。サービスを起動する前にバージョンを確認してください。

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

グローバルコマンドとして使用する場合は、レジストリを明示的に指定してください。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 完全なリファレンス：[Omnitron](../omnitron/overview.md)。

## インストール構成マトリックス — 一般的なセットアップ {#install-matrices--common-setups}

### バックエンドのみのサービス（RPC サーバー、フロントエンドなし） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix トランスポートを備えたサーバー側 Netron はすでに `titan` に含まれているため、追加のインストールは不要です。

### バックエンド + ブラウザー向けクライアント（任意のフロントエンドフレームワーク） {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### バックエンド + React フロントエンド {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### オペレーター管理下のフルプラットフォーム {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### サービス間通信（ある Titan アプリから別の Titan アプリを呼び出す場合） {#service-to-service-one-titan-app-calling-another}

クライアントパッケージは不要です。呼び出し側で `@omnitron-dev/titan/netron` を直接使用してください — API は同じです：

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## 動作確認 {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Omnitron の場合：

```bash
omnitron --version
omnitron ping
```
