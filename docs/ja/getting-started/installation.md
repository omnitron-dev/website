---
sidebar_position: 1
id: "ja/getting-started/installation"
slug: "/ja/docs/getting-started/installation"
title: "インストール"
description: "必要なものだけをインストールします。サーバー側の Netron は Titan に同梱されており、ブラウザー用クライアントは別パッケージです。"
locale: "ja"
canonicalId: "getting-started/installation"
canonicalSha256: "56d6e5a4e729b5ac"
---

# インストール {#installation}

[プロジェクトレジストリ](./package-registry.md#project)を `https://registry.omnitron.dev/` に設定してください。このレジストリは Omnitron パッケージを配信し、サードパーティの依存関係をプロキシします。サインインなしでインストールできます。

以下のパッケージを選択するか、[クイックスタート](./quickstart.md)を実行してください。

| 用途 | パッケージ | 内容 |
| --- | --- | --- |
| サービスを実行する | `@omnitron-dev/titan` | HTTP、WebSocket、TCP、Unix ソケット対応のサーバー側 Netron |
| ブラウザーから呼び出す | `@omnitron-dev/netron-browser` | あらゆる UI フレームワークで利用できるクライアント |
| React フックを追加する | `@omnitron-dev/netron-react` | ブラウザー用クライアント向けのプロバイダー、フック、キャッシュ統合 |
| プロセスとスタックを管理する | `@omnitron-dev/omnitron` | CLI とデーモン |

## 前提条件 {#prerequisites}

| ツール | バージョン | 理由 |
| ---- | ------- | --- |
| **Titan 用 Node.js** | 22+ | クイックスタートでコアの Titan サービスを実行します。 |
| **Lumen、`netron-react`、`testing` 用 Node.js** | 22.12+ | Lumen パッケージ、`titan-lumen`、`netron-react`、`@omnitron-dev/testing` で `engines.node: ">=22.12.0"` が宣言されています。 |
| **Omnitron 用 Node.js** | 22.x 系は 22.14+、23.x 系は 23.6+、または 24+ | デーモンと CLI はネイティブの Node-API 10 バインディング経由で SQLite を使用します。 |
| **pnpm** | 12.31.0 | プラットフォームチェックアウトの `packageManager` 固定バージョンを使用してください。ドキュメントサイトには独自の固定バージョンがあります。クイックスタートでは npm を使用します。 |
| **TypeScript** | 7.x ネイティブコンパイラー | ソースビルドにはネイティブの `tsc` を使用します。Compiler API を利用するライブラリーは、固定された TypeScript 6 互換パッケージを使用します。 |
| **Bun**（任意） | 1.2+ | Titan アプリ（`engines.bun: ">=1.2.0"`）は Bun 上で動作しますが、Omnitron デーモンには Node が必要です |
| **Deno**（任意） | 2.x | Titan アプリは Deno 上で動作しますが、Omnitron デーモンには Node が必要です |
| **Docker**（任意） | 最新版 | `omnitron infra` のプロビジョニングに必要です |

## バックエンド — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

バックエンドフレームワークです。**Titan サービスを構築するために必要なパッケージはこれだけです。** すべてのトランスポートを含むサーバー側 Netron がすでに同梱されています。

```bash
pnpm add @omnitron-dev/titan
```

サブパスインポート（いずれも単一の `@omnitron-dev/titan` パッケージの一部であるため、どれでも使用できます）：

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

ブラウザーや React クライアントと共有するディスクリプターを使う場合は、コントラクトパッケージに `@omnitron-dev/netron-protocol` を追加し、そこから `ServiceDescriptor` をインポートします。ディスクリプターは、ワイヤー名およびバージョンとサービスインターフェースを対応付けます。[サービスコントラクト](../titan/netron/services.md)

公開されている Titan エントリーポイントには次のものがあります。

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`、および `/decorators` から再エクスポートされる 9 つのデコレーター（`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`）のみを含みます。すべてのルートインポートでは**ありません** — `@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` などは `/decorators` にのみ存在します |
| `@omnitron-dev/titan/application` | `Application.create`、および `OnInit` / `OnStart` / `OnStop` / `OnDestroy` インターフェース |
| `@omnitron-dev/titan/lifecycle` | ライフサイクルの*内部機構*：`LifecycleController`、`LifecycleTimeoutError`、`PreparedWork`、`PreparedOperation`、`bucketOf`、`LifecyclePhase`。実装するインターフェースは `/application` にあります |
| `@omnitron-dev/titan/decorators` | すべてのコアデコレーター（`@Service`、`@Public`、`@Validate`、`@Memoize` など） |
| `@omnitron-dev/titan/netron` | **サーバー Netron API** — ピア、サービス、ディスクリプター |
| `@omnitron-dev/titan/netron/transport/http` | HTTP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/unix` | Unix ソケットサーバートランスポート |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP トランスポートミドルウェア（認証、レート制限など） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 検証、RLS コンテキストマッピング |
| `@omnitron-dev/titan/netron/multi-backend` | マルチバックエンドのサーバー側ルーティング |
| `@omnitron-dev/titan/nexus` | DI コンテナーのプリミティブ |
| `@omnitron-dev/titan/validation` | zod の再エクスポート（`z`）、`Contract` / `contract` / `ContractBuilder`、`checkResponseCompatibility`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` は `/decorators` にあります |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（組み込み） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（組み込み） |
| `@omnitron-dev/titan/module/rls` | RLS デコレーター |
| `@omnitron-dev/titan/errors` | `Errors` ファクトリー + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | ランタイム診断スナップショットと検査ヘルパー |
| `@omnitron-dev/titan/types` | 公開されている型のみのエクスポート |
| `@omnitron-dev/titan/utils` | 内部ユーティリティ |
| `@omnitron-dev/titan/tracing` | OpenTelemetry スタイルのトレーシングプリミティブ |

ツリーシェイキングはすべてのサブパスで機能します。本番バンドルには必要な最小限のスコープのみが取り込まれます。

## オプションのバックエンドモジュール {#backend-modules-optional-14-packages}

アプリケーションで使用するモジュールをインストールし、Titan に選択したリリースに揃えてください。たとえば、Readiness プローブを公開し時系列データを記録するアプリケーションでは、ヘルスモジュールとメトリクスモジュールを一緒にインストールできます。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan モジュールカタログ](../titan/modules)には、公開されているパッケージ、その統合ポイント、および追加で必要なドライバーが一覧表示されています。

## ブラウザー用クライアント — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**ブラウザー向けのフレームワーク非依存 RPC クライアントです。** Vanilla JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 内のプレーン JS、Electron レンダラーなど、あらゆるフロントエンドで動作します。

```bash
pnpm add @omnitron-dev/netron-browser
```

直接使用する場合（フレームワークなし）：

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

主な機能：

- 自動再接続付きの HTTP + WebSocket トランスポート
- ミドルウェアパイプライン（認証、認証エラー、CSRF、ロギング、タイミング、エラー変換）
- トークンリフレッシュとタブ間同期を備えた `AuthenticationClient`
- マルチバックエンドルーティング用の `BackendPool`
- stale-while-revalidate 対応の LRU キャッシュ
- サーバーからそのまま往復する型付きエラー

サブパス：

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | ルート — `createClient`、`watchAuthScope`、`AuthenticationClient`、トークンストレージ、トランスポート |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | トランスポートごとの遅延読み込みを備えた `BackendClient` |
| `@omnitron-dev/netron-browser/client/multi-backend` | トランスポートごとの遅延読み込みを備えた `MultiBackendClient` および `createMultiBackendClient` |
| `@omnitron-dev/netron-browser/client/http` | スタンドアロン HTTP トランスポートクライアント `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | スタンドアロン WebSocket トランスポートクライアント `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェアおよび `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | 型付きエラー階層（`NetronError`、`TitanError`、`ErrorCode`、`Errors`、`toTitanError`。`HttpRefusalError` はルートと `/client` から型としてエクスポートされます） |
| `@omnitron-dev/netron-browser/packet` | ワイヤーパケットのエンコーダー / デコーダーおよび型 |
| `@omnitron-dev/netron-browser/types` | クライアント、認証、トランスポート、マルチバックエンドの TypeScript 型 |
| `@omnitron-dev/netron-browser/utils` | ブラウザー用クライアントのヘルパー |

→ 完全なリファレンス：[netron-browser](../frontend/netron/browser.md)

### このパッケージが不要な場合 {#when-youd-skip-this}

- クライアントがブラウザーではない場合。別の Titan アプリ（Node / Bun / Deno）内から呼び出す場合は、`@omnitron-dev/titan/netron` を直接使用してください — サーバー API と Node クライアント API は同じ形式を共有しています。

## React バインディング — `@omnitron-dev/netron-react`（React アプリ専用） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` 上に構築された React フック、プロバイダー、キャッシュ統合機能です。** フロントエンドで React を使用している場合**のみ**インストールしてください。

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` は `@omnitron-dev/netron-browser` を直接の依存関係（および `react` / `react-dom` `>=18.0.0 || >=19.0.0` をピア依存関係）として宣言しています。アプリケーションから直接インポートする場合（たとえば `AuthenticationClient` やトランスポートサブパスなど）は、ご自身の `package.json` にも `@omnitron-dev/netron-browser` を追加してください。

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

提供する主な機能：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`（`@omnitron-dev/netron-react/auth` からエクスポート）
- `<NetronDevtools>`（現在は `@omnitron-dev/netron-react/devtools` からエクスポートされる `null` を返すプレースホルダー）
- テスト用の `TestNetronProvider`（`@omnitron-dev/netron-react/test` からエクスポート）

→ 完全なリファレンス：[netron-react](../frontend/netron/react.md)

### Vue / Svelte / Solid / Angular / Lit の場合 {#for-vue--svelte--solid--angular--lit}

`@omnitron-dev/netron-browser` を直接使用してください。クライアントオブジェクトはフレームワークに関係なく同一のメソッドを備えているため、お使いのフレームワークのリアクティビティプリミティブ（例：Vue の `reactive`、Svelte ストア、Solid シグナル）でラップして使用できます。

将来的にコミュニティ版の `netron-vue` / `netron-svelte` パッケージが `netron-react` と同じ API を提供する可能性がありますが、それらがリリースされるまでは `netron-browser` の直接 API がどのフレームワークでも動作します。

## デザインシステム — `@omnitron-dev/prism`（オプション、React） {#design-system--omnitron-devprism-optional-react}

50 以上の MUI v9 コンポーネント、スキーマ対応フォーム、テーマを提供します。MUI v9 が React 専用であるため、**React 専用**です。

```bash
pnpm add @omnitron-dev/prism
```

→ 完全なリファレンス：[Prism](../frontend/prism)

## ドキュメント公開 — Lumen（オプション） {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ 完全なリファレンス：[Lumen の概要](../lumen/overview.md)

## ユーティリティ（オプション） {#utilities-optional}

内部で使用されており再利用可能な、6 つのフレームワーク非依存パッケージです。

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 完全なリファレンス：[ユーティリティ](../utilities)

## テスト用ユーティリティ（開発専用） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

単一のソースから Node + Bun + Deno に対応するクロスランタイムのテストプリミティブです。→ [テスト](../testing)

## スーパーバイザー（オプトイン） — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

アプリケーションスーパーバイザー + CLI + Web コンソール + MCP サーバーです。**オプションです。** 単一の Titan アプリの規模を超えた場合にのみインストールしてください — 詳しくは [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) をご覧ください。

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

→ 完全なリファレンス：[Omnitron](../omnitron/overview.md)

## インストール構成例 — 一般的なセットアップ {#install-matrices--common-setups}

### バックエンドのみのサービス（RPC サーバー、フロントエンドなし） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix トランスポートを備えたサーバー側 Netron はすでに `titan` に含まれているため、追加のインストールは不要です。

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

### フル構成のオペレーター監視付きプラットフォーム {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### サービス間通信（ある Titan アプリから別の Titan アプリを呼び出す場合） {#service-to-service-one-titan-app-calling-another}

クライアントパッケージは不要です。呼び出し側でも `@omnitron-dev/titan/netron` を直接使用します — 同じ API です。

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
