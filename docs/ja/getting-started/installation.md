---
sidebar_position: 1
id: "ja/getting-started/installation"
slug: "/ja/docs/getting-started/installation"
title: "インストール"
description: "必要なものだけをインストールします。サーバーサイドの Netron は Titan に同梱されており、ブラウザー用クライアントは別パッケージとして提供されています。"
locale: "ja"
canonicalId: "getting-started/installation"
canonicalSha256: "14a05e9d7cccf1b4"
---

# インストール {#installation}

[プロジェクトのレジストリ](./package-registry.md#project)を `https://registry.omnitron.dev/` に設定してください。このレジストリは Omnitron パッケージを配信し、サードパーティの依存関係をプロキシします。サインインなしでインストールできます。

以下からパッケージを選択するか、[クイックスタート](./quickstart.md)を実行してください。

| 用途 | パッケージ | 提供される機能 |
| --- | --- | --- |
| サービスを実行する | `@omnitron-dev/titan` | HTTP、WebSocket、TCP、および Unix ソケット対応のサーバーサイド Netron |
| ブラウザーから呼び出す | `@omnitron-dev/netron-browser` | 任意の UI フレームワークで利用できるクライアント |
| React フックを追加する | `@omnitron-dev/netron-react` | ブラウザークライアント向けのプロバイダー、フック、およびキャッシュ統合 |
| プロセスとスタックを管理する | `@omnitron-dev/omnitron` | CLI およびデーモン |

## 前提条件 {#prerequisites}

| ツール | バージョン | 用途・理由 |
| ---- | ------- | --- |
| **Titan 向け Node.js** | 22+ | クイックスタートでサービスを実行するために使用します。 |
| **Omnitron 向け Node.js** | 22.x 系は 22.14+、23.x 系は 23.6+、または 24+ | デーモンと CLI がネイティブ Node-API 10 バインディング経由で SQLite を使用するためです。 |
| **pnpm** | 12.16.1 | プラットフォームのチェックアウトにおける `packageManager` の固定バージョンを使用してください。ドキュメントサイトには独自の固定バージョンがあります。クイックスタートでは npm を使用します。 |
| **TypeScript** | 7.x ネイティブコンパイラ | ソースビルドにはネイティブの `tsc` を使用します。Compiler API を利用するライブラリは、固定バージョンの TypeScript 6 互換パッケージを使用します。 |
| **Bun**（任意） | 1.x | Titan アプリは Bun 上で実行可能ですが、Omnitron デーモンには Node が必要です。 |
| **Deno**（任意） | 2.x | Titan アプリは Deno 上で実行可能ですが、Omnitron デーモンには Node が必要です。 |
| **Docker**（任意） | 最新版 | `omnitron infra` のプロビジョニングに必要です。 |

## バックエンド — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

バックエンドフレームワークです。**Titan サービスを構築するために必要なパッケージはこれだけです。** すべてのトランスポートを含むサーバーサイド Netron がすでに組み込まれています。

```bash
pnpm add @omnitron-dev/titan
```

サブパスインポート（いずれも単一の `@omnitron-dev/titan` パッケージに含まれているため、必要に応じてどれでも使用できます）：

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

ブラウザーまたは React クライアントと共有するデスクリプタの場合は、コントラクトパッケージに `@omnitron-dev/netron-protocol` を追加し、そこから `ServiceDescriptor` をインポートしてください。デスクリプタは、ワイヤー名およびバージョンをサービスインターフェースと対にします。[サービスコントラクト](../titan/netron/services.md)

Titan の公開エントリーポイントには以下のものが含まれます。

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`、および `/decorators` から再エクスポートされるちょうど 9 つのデコレーター（`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`）。すべてをルートからインポートできるわけでは**ありません**。`@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` などは `/decorators` にのみ含まれます |
| `@omnitron-dev/titan/application` | `Application.create`、および `OnInit` / `OnStart` / `OnStop` / `OnDestroy` インターフェース |
| `@omnitron-dev/titan/lifecycle` | ライフサイクルの*内部機構*：`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecyclePhase`。実際に実装するインターフェースは `/application` にあります |
| `@omnitron-dev/titan/decorators` | すべてのコアデコレーター（`@Service`、`@Public`、`@Validate`、`@Memoize` など） |
| `@omnitron-dev/titan/netron` | **サーバー Netron API** — ピア、サービス、デスクリプタ |
| `@omnitron-dev/titan/netron/transport/http` | HTTP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/unix` | Unix ソケットサーバートランスポート |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP トランスポートミドルウェア（認証、レート制限など） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 検証、RLS コンテキストマッピング |
| `@omnitron-dev/titan/netron/multi-backend` | マルチバックエンドのサーバーサイドルーティング |
| `@omnitron-dev/titan/nexus` | DI コンテナープリミティブ |
| `@omnitron-dev/titan/validation` | zod の再エクスポート（`z`）、`Contract` / `contract` / `ContractBuilder`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` は `/decorators` にあります |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（組み込み） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（組み込み） |
| `@omnitron-dev/titan/module/rls` | RLS デコレーター |
| `@omnitron-dev/titan/errors` | `Errors` ファクトリーおよび `TitanError` |
| `@omnitron-dev/titan/types` | 公開用の型のみのエクスポート |
| `@omnitron-dev/titan/utils` | 内部ユーティリティ |
| `@omnitron-dev/titan/tracing` | OpenTelemetry 形式のトレーシングプリミティブ |

すべてのサブパスでツリーシェイキングが機能します。本番バンドルでは、必要な最小限のスコープのみがインポートされます。

## オプションのバックエンドモジュール {#backend-modules-optional-14-packages}

アプリケーションで使用するモジュールをインストールし、Titan で選択したリリースに合わせて管理してください。たとえば、レディネスプローブを公開して時系列データを記録するアプリケーションでは、ヘルスモジュールとメトリクスモジュールを一緒にインストールできます。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan モジュールカタログ](../titan/modules)には、公開されているパッケージ、その統合ポイント、および追加で必要となるドライバーの一覧が記載されています。

## ブラウザー用クライアント — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**フレームワーク非依存のブラウザー向け RPC クライアントです。** バニラ JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 内のプレーン JS、Electron レンダラーなど、あらゆるフロントエンドで動作します。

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

主な機能：

- 自動再接続機能を備えた HTTP および WebSocket トランスポート
- ミドルウェアパイプライン（認証、リトライ、キャッシュ、サーキットブレーカー、トレーシング）
- トークンのリフレッシュとタブ間同期を備えた `AuthenticationClient`
- マルチバックエンドルーティング用の `BackendPool`
- stale-while-revalidate 対応の LRU キャッシュ
- サーバーから型情報を維持したままラウンドトリップされる型付きエラー

サブパス：

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | ルート — `createClient`、および `AuthenticationClient`、トークンストレージ、トランスポート |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェア |
| `@omnitron-dev/netron-browser/errors` | 型付きエラー階層 |

→ 詳細リファレンス：[netron-browser](../frontend/netron/browser.md)。

### このパッケージが不要な場合 {#when-youd-skip-this}

- クライアントがブラウザーではない場合。別の Titan アプリ（Node / Bun / Deno）の内部では `@omnitron-dev/titan/netron` を直接使用してください。サーバー側と Node クライアント側の API は同じ形式を共有しています。

## React バインディング — `@omnitron-dev/netron-react`（React アプリ専用） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` 上に構築された React フック、プロバイダー、およびキャッシュ統合です。** フロントエンドで React を使用する場合に**のみ**インストールしてください。

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

`netron-react` パッケージは `netron-browser` をピア依存関係（peer dependency）として必要とするため、両方をインストールしてください。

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

主な提供機能：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>`（React DevTools 風のパネル）
- テスト用の `TestNetronProvider`

→ 詳細リファレンス：[netron-react](../frontend/netron/react.md)。

### Vue / Svelte / Solid / Angular / Lit をお使いの場合 {#for-vue--svelte--solid--angular--lit}

`@omnitron-dev/netron-browser` を直接使用してください。クライアントオブジェクトはフレームワークにかかわらず同一のメソッドを備えているため、お使いのフレームワークのリアクティビティプリミティブ（例：Vue の `reactive`、Svelte ストア、Solid シグナル）でラップして利用できます。

コミュニティ製の `netron-vue` や `netron-svelte` パッケージが登場すれば、`netron-react` とまったく同じ API を提供できるようになります。それらがリリースされるまでは、`netron-browser` のダイレクト API があらゆるフレームワークで動作します。

## デザインシステム — `@omnitron-dev/prism`（任意、React 専用） {#design-system--omnitron-devprism-optional-react}

50 以上の MUI v9 コンポーネント、スキーマ対応フォーム、およびテーマを提供します。MUI v9 が React ベースであるため、**React 専用**です。

```bash
pnpm add @omnitron-dev/prism
```

→ 詳細リファレンス：[Prism](../frontend/prism)。

## ユーティリティ（任意） {#utilities-optional}

内部で使用されており、再利用も可能な 5 つのフレームワーク非依存パッケージです：

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 詳細リファレンス：[ユーティリティ](../utilities)。

## テストユーティリティ（開発環境専用） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

単一のソースから Node、Bun、Deno に対応するクロスランタイムテストプリミティブです。→ [テスト](../testing)。

## スーパーバイザー（オプトイン） — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

アプリケーションスーパーバイザー、CLI、Web コンソール、および MCP サーバーのセットです。**任意で導入できます。** 単一の Titan アプリの規模を超えた場合にのみインストールしてください。詳細は [Titan と Omnitron の比較](../foundations/titan-vs-omnitron.md) をご覧ください。

プロジェクトローカルの CLI として使用するには、構成済みのワークスペースにパッケージをインストールしてください。サービスを起動する前にバージョンを確認してください。

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

グローバルコマンドとしてインストールする場合は、レジストリを明示的に指定してください。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 詳細リファレンス：[Omnitron](../omnitron/overview.md)。

## インストール構成例 — 一般的なセットアップ {#install-matrices--common-setups}

### バックエンドのみのサービス（RPC サーバー、フロントエンドなし） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP、WS、TCP、および Unix トランスポートを備えたサーバーサイド Netron はすでに `titan` に含まれているため、追加のインストールは不要です。

### バックエンド + ブラウザー用クライアント（任意のフロントエンドフレームワーク） {#backend--browser-client-any-frontend-framework}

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

### オペレーター監視を備えたフルプラットフォーム {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### サービス間通信（Titan アプリから別の Titan アプリを呼び出す場合） {#service-to-service-one-titan-app-calling-another}

クライアントパッケージは不要です。呼び出し元で `@omnitron-dev/titan/netron` を直接使用してください。API は同じです：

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
