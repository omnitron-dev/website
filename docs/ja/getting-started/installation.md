---
sidebar_position: 1
id: "ja/getting-started/installation"
slug: "/ja/docs/getting-started/installation"
title: "インストール"
description: "必要なものだけをインストールします。サーバー側の Netron は Titan に同梱されており、ブラウザー向けクライアントは別パッケージとして提供されます。"
locale: "ja"
canonicalId: "getting-started/installation"
canonicalSha256: "d57af4935e37889f"
---

# インストール {#installation}

[プロジェクトレジストリ](./package-registry.md#project)を `https://registry.omnitron.dev/` に設定してください。このレジストリは Omnitron パッケージを配信し、サードパーティの依存関係もプロキシします。サインインなしでインストールできます。

以下の表から必要なパッケージを選ぶか、[クイックスタート](./quickstart.md)を実行してください。

| 用途 | パッケージ | 提供内容 |
| --- | --- | --- |
| サービスを実行する | `@omnitron-dev/titan` | HTTP、WebSocket、TCP、Unix ソケットに対応したサーバー側 Netron |
| ブラウザーから呼び出す | `@omnitron-dev/netron-browser` | 任意の UI フレームワークで利用できるクライアント |
| React フックを追加する | `@omnitron-dev/netron-react` | ブラウザークライアント向けのプロバイダー、フック、キャッシュ統合 |
| プロセスとスタックを管理する | `@omnitron-dev/omnitron` | CLI とデーモン |

## 前提条件 {#prerequisites}

| ツール | バージョン | 理由 |
| ---- | ------- | --- |
| **Titan 用 Node.js** | 22+ | クイックスタートでコアの Titan サービスを実行します。 |
| **Lumen、`netron-react`、`testing` 用 Node.js** | 22.12+ | Lumen パッケージ、`titan-lumen`、`netron-react`、`@omnitron-dev/testing` で `engines.node: ">=22.12.0"` が宣言されています。 |
| **Omnitron 用 Node.js** | 22.x 系は 22.14+、23.x 系は 23.6+、または 24+ | デーモンと CLI はネイティブの Node-API 10 バインディング経由で SQLite を使用します。 |
| **pnpm** | 12.16.1 | プラットフォームのチェックアウトで固定された `packageManager` を使用してください。ドキュメントサイトには独自のバージョン指定があります。クイックスタートでは npm を使用します。 |
| **TypeScript** | 7.x ネイティブコンパイラ | ソースビルドではネイティブの `tsc` を使用します。Compiler API を利用するライブラリでは、バージョン固定された TypeScript 6 互換パッケージを使用します。 |
| **Bun**（オプション） | 1.2+ | Titan アプリ（`engines.bun: ">=1.2.0"`）は Bun 上で動作しますが、Omnitron デーモンには Node が必要です |
| **Deno**（オプション） | 2.x | Titan アプリは Deno 上で動作しますが、Omnitron デーモンには Node が必要です |
| **Docker**（オプション） | latest | `omnitron infra` によるプロビジョニングに必要です |

## バックエンド — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

バックエンドフレームワークです。**Titan サービスを構築するために必要なパッケージはこれだけです。** すべてのトランスポートを含むサーバー側の Netron もすでに同梱されています。

```bash
pnpm add @omnitron-dev/titan
```

サブパスインポート（いずれも単一の `@omnitron-dev/titan` パッケージに含まれているため、どれでも利用できます）：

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

ブラウザーまたは React クライアントと共有するディスクリプターを使う場合は、コントラクトパッケージに `@omnitron-dev/netron-protocol` を追加し、そこから `ServiceDescriptor` をインポートしてください。ディスクリプターはワイヤー名およびバージョンとサービスインターフェースを結び付けます。[サービスコントラクト](../titan/netron/services.md)

公開されている Titan のエントリーポイントは以下のとおりです。

| サブパス | 内容 |
| ------- | ---- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`、および `/decorators` から再エクスポートされる 9 つのデコレーター（`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`）のみを含みます。すべてのルートインポートでは**ありません**。`@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` などは `/decorators` にのみ存在します |
| `@omnitron-dev/titan/application` | `Application.create`、および `OnInit` / `OnStart` / `OnStop` / `OnDestroy` インターフェース |
| `@omnitron-dev/titan/lifecycle` | ライフサイクルの*基盤機構*：`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecyclePhase`。実装するインターフェースは `/application` にあります |
| `@omnitron-dev/titan/decorators` | すべてのコアデコレーター（`@Service`、`@Public`、`@Validate`、`@Memoize` など） |
| `@omnitron-dev/titan/netron` | **サーバー側 Netron API** — ピア、サービス、ディスクリプター |
| `@omnitron-dev/titan/netron/transport/http` | HTTP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP サーバートランスポート |
| `@omnitron-dev/titan/netron/transport/unix` | Unix ソケットサーバートランスポート |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP トランスポートミドルウェア（認証、レート制限など） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 検証、RLS コンテキストマッピング |
| `@omnitron-dev/titan/netron/multi-backend` | マルチバックエンドのサーバー側ルーティング |
| `@omnitron-dev/titan/nexus` | DI コンテナープリミティブ |
| `@omnitron-dev/titan/validation` | zod の再エクスポート（`z`）、`Contract` / `contract` / `ContractBuilder`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` は `/decorators` にあります |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（組み込み） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（組み込み） |
| `@omnitron-dev/titan/module/rls` | RLS デコレーター |
| `@omnitron-dev/titan/errors` | `Errors` ファクトリ + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | ランタイム診断スナップショットと検査ヘルパー |
| `@omnitron-dev/titan/types` | 型のみの公開エクスポート |
| `@omnitron-dev/titan/utils` | 内部ユーティリティ |
| `@omnitron-dev/titan/tracing` | OpenTelemetry スタイルのトレーシングプリミティブ |

ツリーシェイキングはすべてのサブパスで機能します。本番バンドルには必要な最小限のスコープのみが取り込まれます。

## オプションのバックエンドモジュール {#backend-modules-optional-14-packages}

アプリケーションで使用するモジュールをインストールし、Titan 用に選択したリリースとバージョンを揃えてください。たとえば、Readiness プローブを公開し時系列データを記録するアプリケーションでは、health モジュールと metrics モジュールを一緒にインストールできます。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

公開されているパッケージ、統合ポイント、および追加で必要となるドライバーの一覧は、[Titan モジュールカタログ](../titan/modules)で確認できます。

## ブラウザークライアント — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**ブラウザー向けのフレームワーク非依存 RPC クライアントです。** バニラ JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 内のプレーン JS、Electron レンダラーなど、あらゆるフロントエンドで動作します。

```bash
pnpm add @omnitron-dev/netron-browser
```

フレームワークを使わずに直接利用する場合：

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

以下の機能を備えています：

- 自動再接続付きの HTTP + WebSocket トランスポート。
- ミドルウェアパイプライン（認証、リトライ、キャッシュ、サーキットブレーカー、トレーシング）。
- トークンリフレッシュとタブ間同期を備えた `AuthenticationClient`。
- マルチバックエンドルーティング向けの `BackendPool`。
- stale-while-revalidate 対応の LRU キャッシュ。
- サーバーとの往復で型情報が失われない型付きエラー。

サブパス一覧：

| サブパス | 内容 |
| ------- | ---- |
| `@omnitron-dev/netron-browser` | ルート — `createClient`、`watchAuthScope`、`AuthenticationClient`、トークンストレージ、トランスポート |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | トランスポートごとの遅延読み込みを備えた `BackendClient` |
| `@omnitron-dev/netron-browser/client/multi-backend` | トランスポートごとの遅延読み込みを備えた `MultiBackendClient` と `createMultiBackendClient` |
| `@omnitron-dev/netron-browser/client/http` | スタンドアロン HTTP トランスポートクライアント `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | スタンドアロン WebSocket トランスポートクライアント `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェアと `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | 型付きエラー階層（`RefusalError`、`NetronError`、`TitanError`、`ErrorCode`） |
| `@omnitron-dev/netron-browser/packet` | ワイヤーパケットのエンコーダー／デコーダーおよび型定義 |
| `@omnitron-dev/netron-browser/types` | クライアント、認証、トランスポート、マルチバックエンドの TypeScript 型 |
| `@omnitron-dev/netron-browser/utils` | ブラウザークライアントヘルパー |

→ 詳細リファレンス：[netron-browser](../frontend/netron/browser.md)

### このパッケージが不要な場合 {#when-youd-skip-this}

- クライアントがブラウザーではない場合。別の Titan アプリ（Node / Bun / Deno）の内部から呼び出す場合は、`@omnitron-dev/titan/netron` を直接使用してください。サーバー側と Node クライアント側の API は同じ形状を共有しています。

## React バインディング — `@omnitron-dev/netron-react`（React アプリ専用） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` 上に構築された React フック、プロバイダー、キャッシュ統合です。** フロントエンドで React を使用する場合に**のみ**インストールしてください。

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` は `@omnitron-dev/netron-browser` を直接の依存関係として宣言しています（また `react` / `react-dom` の `>=18.0.0 || >=19.0.0` をピア依存関係として宣言しています）。アプリケーションから `@omnitron-dev/netron-browser`（たとえば `AuthenticationClient` やトランスポートサブパス）を直接インポートする場合は、ご自身の `package.json` にも `@omnitron-dev/netron-browser` を追加してください。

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

以下の機能を提供します：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>`（React DevTools 風のパネル）
- テスト用の `TestNetronProvider`

→ 詳細リファレンス：[netron-react](../frontend/netron/react.md)

### Vue / Svelte / Solid / Angular / Lit の場合 {#for-vue--svelte--solid--angular--lit}

`@omnitron-dev/netron-browser` を直接使用してください。クライアントオブジェクトのメソッドはフレームワークを問わず同一であるため、お使いのフレームワークのリアクティビティプリミティブ（例：Vue の `reactive`、Svelte ストア、Solid シグナル）でラップして利用できます。

コミュニティによる `netron-vue` や `netron-svelte` パッケージが登場すれば、`netron-react` とまったく同じ API を備えることになります。それらが公開されるまでは、`netron-browser` の直接 API がどのフレームワークでもそのまま動作します。

## デザインシステム — `@omnitron-dev/prism`（オプション、React） {#design-system--omnitron-devprism-optional-react}

50 以上の MUI v9 コンポーネント、スキーマ対応フォーム、テーマを提供します。MUI v9 が React ベースであるため、**React 専用**です。

```bash
pnpm add @omnitron-dev/prism
```

→ 詳細リファレンス：[Prism](../frontend/prism)

## ドキュメント公開 — Lumen（オプション） {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ 詳細リファレンス：[Lumen 概要](../lumen/overview.md)

## ユーティリティ（オプション） {#utilities-optional}

内部で使用されており、単体でも再利用可能な 6 つのフレームワーク非依存パッケージです：

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 詳細リファレンス：[ユーティリティ](../utilities)

## テストユーティリティ（開発専用） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

単一のソースから Node + Bun + Deno に対応するクロスランタイムテストプリミティブです。→ [テスト](../testing)

## スーパーバイザー（オプトイン） — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

アプリケーションスーパーバイザー + CLI + Web コンソール + MCP サーバーです。**オプション**のため、単一の Titan アプリで収まりきらなくなった場合にのみインストールしてください。詳細は [Titan と Omnitron の比較](../foundations/titan-vs-omnitron.md)を参照してください。

プロジェクトローカルの CLI として利用するには、構成済みのワークスペースにパッケージをインストールしてください。サービスを起動する前にバージョンを確認してください。

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

グローバルコマンドとしてインストールする場合は、レジストリを明示的に指定してください。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 詳細リファレンス：[Omnitron](../omnitron/overview.md)

## インストール構成例 — 一般的なセットアップ {#install-matrices--common-setups}

### バックエンドのみのサービス（RPC サーバー、フロントエンドなし） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix トランスポートを備えたサーバー側 Netron はすでに `titan` に同梱されているため、追加のインストールは不要です。

### バックエンド + ブラウザークライアント（任意のフロントエンドフレームワーク） {#backend--browser-client-any-frontend-framework}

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

### オペレーター管理付きのフルプラットフォーム {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### サービス間通信（ある Titan アプリから別の Titan アプリを呼び出す場合） {#service-to-service-one-titan-app-calling-another}

クライアントパッケージは不要です。呼び出し元で `@omnitron-dev/titan/netron` をそのまま同じ API で使用してください：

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
