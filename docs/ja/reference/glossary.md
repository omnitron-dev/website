---
sidebar_position: 2
id: "ja/reference/glossary"
slug: "/ja/docs/reference/glossary"
title: "用語集"
description: "スタック全体で使用されるすべての用語と相互参照です。"
locale: "ja"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# 用語集 {#glossary}

スタック全体で使用される用語集です。相互参照が付いており、クリックすると詳細なページへ移動できます。

## A {#a}

**Application** — `Application.create(module, options)` によって作成される Titan のルートオブジェクトです。DI コンテナ、Netron トランスポート、およびライフサイクルフックを所有します。
→ [Application](../titan/application)

**`@Auth(opts)`** — Netron RPC 呼び出しをロール／権限／ポリシーによって制御する、`@omnitron-dev/titan/decorators` のメソッドデコレータです。`@Auth({ roles: ['admin'] })` のように使用します。（`@omnitron-dev/titan-auth` は別の `@RequireAuth` / `@RequireRole` デコレータを提供します。）
→ [Netron 認証](../titan/netron/authentication.md)

**`AuthenticationClient`** — ブラウザ側の認証状態マネージャー（`@omnitron-dev/netron-browser` 提供）です。トークンの保存、自動更新、タブ間の同期を行います。
→ [netron-browser 認証](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` 組み込みのワーカープールスケーラーです。CPU / キュー深度 / メモリに基づいて `instances` を調整します。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — リトライ試行間の指数関数的遅延です。`computeBackoff()` が共通プリミティブです。

**`BackendPool`** — マルチバックエンド RPC クライアントです。サービス名のパターンによって呼び出しを異なる Netron サーバーにルーティングします。
→ [マルチバックエンド](../frontend/netron/multi-backend.md)

**Block** — Prism の高レベル複合コンポーネントです（`<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`）。
→ [Prism ブロック](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` をエクスポートするアプリごとのエントリポイントです。オーケストレーターはこれをインポートして、アプリのプロセストポロジを把握します。
→ [設定](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` 用の `[service, method, args]` です。引数はディープイコールで比較されます。

**`@Cacheable`** — `titan-cache` でメソッドの戻り値をメモ化します。

**`cuid`** — 衝突耐性のある URL セーフな ID ジェネレーターです。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — N 回連続で失敗するとトリップし、クールダウン期間中はフェイルファストします。1 回のプローブでハーフオープン状態になります。
→ [ブラウザクライアント / Fluent HTTP インターフェース](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 1 つのフォークがブートストラップ全体をエンドツーエンドで実行する、アプリごとの起動モードです。**module-worker mode** と対比されます。

**Cluster** — リーダー選出と状態レプリケーションを備えた Omnitron デーモンの集合です。**fleet**（選出なし）とは異なります。
→ [Cluster と Fleet](../omnitron/cluster.md)

**`cnf.fp`** — HMAC を介して短命のアクセストークンを長命のリフレッシュトークン ID に紐付ける JWT クレームです。リフレッシュチェーンがローテーションされると、アクセストークンを即座に無効化します。

**Codegen** — サーバーとクライアント間の変換ステップ（例: OpenAPI → TS、protobuf → TS）です。このスタックでは codegen を**一切**使用しません。

**Container** — DI レジストリであり、プロバイダーを解決してキャッシュします。Nexus プリミティブ上に構築されています。

**Container identity check** — アプリのモジュールがインポートする `Container` クラスが、デーモンのものと物理的に同一のクラスであることを保証する起動時ガードです。バージョンが異なる場合、原因不明の障害ではなく明示的なエラーを発生させます。

**Contextual injection** — 同一の DI トークンに対し、リクエストコンテキスト（マルチテナント、マルチ環境）ごとに異なるプロバイダーを選択します。

**Contract** — TypeScript のサービスインターフェースであり、サーバーとクライアント間のコントラクト（契約）です。

## D {#d}

**Daemon** — 長時間稼働する Omnitron スーパーバイザープロセスです。常時稼働し、他のすべての要素（CLI、Web アプリ）は一時的なものです。
→ [デーモン](../omnitron/daemon.md)

**Decorator** — TypeScript のメタデータ構文です。`@Service`、`@Public`、`@Inject` などがあり、DI と Netron の文法を駆動します。
→ [デコレータカタログ](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 内でエコシステム（アプリ、スタック、インフラストラクチャ、スーパービジョン）を宣言する関数です。

**`defineSystem(definition)`** — アプリごとの `bootstrap.ts` 内でプロセストポロジ（`IProcessEntry[]`）を宣言する関数です。

**DI** — 依存性注入（Dependency Injection）です。コンテナはコンストラクタまたは `@Inject(token)` で宣言された依存関係を解決します。

**Discovery** — サービスディスカバリのプリミティブ（`titan-discovery`）です。ハートビートを備えた Redis バックエンドのレジストリであり、マルチ Pod に対応しています。

**DLQ** — デッドレターキュー（Dead-letter queue）です。失敗した通知は手動検査のためにここに格納されます。

**DTO** — データ転送オブジェクト（Data Transfer Object）です。RPC メソッドによって返される型付きの構造です。

## E {#e}

**Ecosystem** — トップレベルのプロジェクト設定（`omnitron.config.ts`）です。アプリ、スタック、スーパービジョン、インフラストラクチャを列挙します。

**Edge** — ユーザーの近くで短命のリクエストを処理するために設計されたランタイム（Cloudflare Workers、Deno Deploy）です。Omnitron デーモンではサポートされていません（Node 専用）。

**Event-bus** — サービス間のイベント配信です。`titan-events` はプロセス内バスを提供し、`titan-notifications` はプロセス間の永続的な配信を追加します。

## F {#f}

**Fan-out architecture** — 本番環境向けの構成です。1 つの認証用アプリと N 個の専門アプリが JWT と Redis セッションレジストリを共有します。

**`<Field>`** — Prism の RHF にバインドされたフォームフィールドの名前空間（`Field.Text`、`Field.Select` など）です。`zodResolver` およびオプションの `<SchemaProvider>` ローカライズ済みバリデーションビルダーと組み合わせて使用します。

**Fleet** — エイリアスでアドレス指定されるリモートデーモンのインベントリです。**cluster**（リーダー選出を追加したもの）とは別物です。

**`forFeature(...)`** — `forRoot` の後に機能ごとの追加設定（リポジトリ、インジケーター、名前付きクライアント）を追加するモジュールファクトリです。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — トップレベルのモジュールファクトリです。同期設定と非同期設定に対応します。

**`forWorker(...)`** — ワーカー Pod（対してプロデューサー Pod）向けの `titan-notifications` 固有のファクトリです。

## G {#g}

**Gateway** — Omnitron にバンドルされている OpenResty/Lua リバースプロキシです。スタックごとにプロビジョニングされ、Lua によるメンテナンスモードをサポートします。

**Glossary** — このページです。

## H {#h}

**Health probe** — サービスのステータスを返す Live/Ready チェックです。`titan-health` インジケーターによって動作します。

**Hook** — `IAppDefinition` / `IProcessEntry` で宣言されるライフサイクルコールバック（`beforeStart`、`afterStart`、`onHealthCheck` など）です。

## I {#i}

**Infrastructure subsystem** — Postgres / Redis / S3 / カスタムコンテナ向けの Omnitron の宣言的プロビジョナーです。
→ [インフラストラクチャ](../omnitron/infrastructure.md)

**`@Inject(token)`** — トークンベースの解決対象としてパラメータまたはプロパティをマークする DI デコレータです。

**`@Injectable()`** — クラスを DI でインスタンス化可能としてマークするクラスデコレータです。

**`IProcessEntry`** — `defineSystem` におけるプロセスごとの仕様です。正確に 1 つのフォーク（または `instances > 1` の場合は N 個のフォーク）になります。

## J {#j}

**JWKS** — JSON Web Key Set です。RS256 JWT を検証するために使用される公開鍵であり、URL によってローテーションされます。

**JWT** — JSON Web Token です。デフォルトの認証クレデンシャルです。

## K {#k}

**Kb** — `omnitron kb mcp` を支えるナレッジベースフレームワークです。
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` に同梱されている Kysely とプラグイン群（RLS、論理削除、タイムスタンプ、監査ログ）です。

## L {#l}

**L1 / L2 cache** — 2 層キャッシュです。L1 はプロセス内（LRU/LFU）、L2 は Redis（永続）です。

**Leader election** — クラスターモード向けの PostgreSQL リースベースのコーディネーションです（`discovery: 'postgres'`、`leaseTtlMs` のデフォルトは 15 秒、`heartbeatInterval` のデフォルトは 2 秒）。

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` の流れです（プロバイダー上では `onInit`/`onDestroy`、`@Module` クラスおよび `Application` フックでは `onStart`/`onStop` が使用されます）。

**Logger** — pino ベースの構造化ロガーであり、組み込みモジュールです。

**Lua maintenance flag** — Redis 内のゲートウェイレベルのトグルです。切り替えることで、再起動せずにメンテナンスページ付きの 503 を返すことができます。

**Lumen** — ドキュメントコンパイラおよびパブリッシングシステム（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）です。
→ [Lumen 概要](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol です。AI エージェントがツールを検出して呼び出すための標準規格です。Omnitron の MCP サーバーは 60 個の型付きツール（デーモンツール 49 個 + KB ツール 11 個）を公開しています。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — バイナリシリアライズ形式です。Netron のデフォルトのワイヤーフォーマットであり、Date / Map / Set / BigInt / Error を保持します。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 呼び出しごとにプラガブルなフックです。pre-request / post-response / error の 3 つのステージがあります。
→ [ミドルウェア](../frontend/netron/middleware.md)

**Module** — 構成の単位です。`@Module({...})` を持つクラスで、プロバイダー、インポート、エクスポートを宣言します。

**Module-worker mode** — 各 `IProcessEntry` がそのプロセスのモジュールファイルのみをインポートする独立したフォークとなる、アプリごとの起動モードです。**classic mode** と対比されます。

## N {#n}

**Nexus** — Titan が使用するカスタム DI コンテナです。クラストークンベースであり、コンテキスト依存のインジェクションをサポートします。

**Netron** — Titan の RPC プレーンです。4 つのトランスポート上で同じ `@Service` を扱います。→ [Netron](../titan/netron)

**Node** — Node.js プロセスまたはフリートノード（マシン）のいずれかを指します。文脈によって区別されます。

**`NodeInfo`** — Discovery のノードごとのメタデータ（ID、アドレス、サービス、タイムスタンプ）です。

## O {#o}

**`OmnitronDaemon`** — デーモンの主要な RPC サービスです。start/stop/restart/scale/inspect/watch など 32 個のメソッドを備えています。
→ [サービスリファレンス](../omnitron/services-reference.md)

**Operator** — CLI / コンソール / MCP を介してプラットフォームを操作する人間またはエージェントです。また、中間の RBAC ロール（`viewer < operator < admin`）でもあります。

**Orchestrator** — デーモン内部のサブシステムで、アプリごとの起動を処理します（ブートストラップローダー、ts-compiler、ファイルウォッチャー、依存関係リゾルバーなど）。
→ [オーケストレーター](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices ロードバランシングです。ランダムに 2 つのワーカーを選び、負荷の少ない方にディスパッチすることで、ほぼ最適な分散を実現します。

**PaaS** — Platform-as-a-Service です。Fly.io / Railway / Render などを指します。

**`@PostConstruct`** / **`@PreDestroy`** — メソッドに付与するライフサイクルデコレータです。

**`@Process()`** — クラスを `titan-pm` ワーカープロセスとしてマークします。

**`@Public()`** — Netron 上でメソッドを公開するマーカー（core）、認証バイパスマーカー（titan-auth）、ワーカー IPC マーカー（titan-pm）です。3 つの異なる効果を持つデコレータがあり、インポート元によって区別されます。

**Pillar** — スタックの最上位レイヤーです（Titan、Netron、Prism、Lumen、Omnitron）。

**`<PrismProvider>`** — Prism コンポーネントのルートプロバイダーです。MUI テーマやスナックバーなどをセットアップします。

## Q {#q}

**Query cache** — QueryCache 上に構築された、netron-react の React 対応キャッシュです。`useQuery` / `useMutation` を支えます。

## R {#r}

**RBAC** — ロールベースアクセス制御（Role-Based Access Control）です。viewer、operator、admin の 3 つの組み込みロールがあります。

**Reconciler** — インフラストラクチャサブシステムのループ処理です。宣言されたサービスと実際のコンテナを比較し、作成 / 再作成 / 再起動 / 削除を行います。

**RLS** — 行レベルセキュリティ（Row-Level Security）です。Postgres の機能であり、`titan-database` の Kysera プラグインが SQL レイヤーでテナント分離を強制します。

**Route** — RPC では存在しません（サービスは URL ではなくメソッドを所有します）。Web アプリでは react-router-dom のパスを指します。

## S {#s}

**Sandbox** — コンテキストごとに分離された DI スコープです。マルチテナントのリクエスト処理に使用されます。

**Schema-aware form** — Prism の `<SchemaProvider>` + `<Field>` パターンです。スキーマが入力タイプ、必須項目、制約を駆動します。

**Service** — `@Service('name@version')` を持つクラスです。Netron を介して `@Public()` メソッドを公開します。

**Service descriptor** — サービスに関するランタイムメタデータ（名前、バージョン、メソッド、スキーマ）です。`getServiceDescriptor` によって返されます。

**Session** — ユーザー認証セッションです。ID は Redis の `omni:session:{sid}` に保存され、削除によって即座に失効させることができます。

**Stack** — プロジェクト内の名前付き環境（dev / staging / prod）です。それぞれ独自のインフラオーバーライドを持つことができます。

**Stale-while-revalidate** — 古いデータを返しつつバックグラウンドで更新するキャッシュ戦略です。`titan-cache` ではこの名前のオプションが宣言されていますが、現在の実装では使用されていません。

## T {#t}

**TTL** — 有効期間（Time-to-live）です。キャッシュエントリ、セッションレコード、ディスカバリのハートビートに使用されます。

**`titan-X`** — 個別にインストール可能な公式ワークスペースパッケージです（例: `titan-auth`、`titan-cache`）。

**Topology** — クロスプロセスサービスメッシュを制御する、プロセスごとの `expose` / `access` 宣言です。

**Transport** — ワイヤーフォーマットです。Netron は HTTP、WS、TCP、Unix の 4 つに対応しています。

**Tutorial** — 6 ステップのウォークスルーです。
→ [チュートリアル](../tutorial)

## U {#u}

**Unix socket** — ローカル IPC メカニズムです。Omnitron デーモンのデフォルトの管理プレーン（`~/.omnitron/daemon.sock`）です。

**Uptime bar** — Web アプリ内のノードごとの 90 日間の緑／黄／赤の稼働状況ビジュアライゼーションです。

## V {#v}

**`@Validate({ input: schema })`** — メソッド本体の実行前に zod スキーマを実行するデコレータです。不正な入力の場合は `Errors.validation` をスローします。

**Viewer** — 最も権限の低い RBAC ロールです。読み取り専用であり、list / inspect / status / metrics / health / logs を閲覧できます。

## W {#w}

**WAL** — Write-Ahead Log（先行書き込みログ）です。`titan-telemetry-relay` で永続的なバッファリングに使用されます。

**Worker pool** — P2C ロードバランシングを備えたマルチインスタンスのプロセスグループです。`titan-pm` によって管理されます。

## Z {#z}

**Zod** — スキーマライブラリです。バリデーション、設定、コントラクト型に幅広く使用されます。`@omnitron-dev/titan/validation` から再エクスポートされています。

**Zero codegen** — このスタックの特徴的な性質です。サーバーとクライアント間に生成コードはなく、TypeScript コンパイラのみが信頼できる唯一の情報源となります。

## 関連項目 {#see-also}

- [パッケージリファレンス](./packages.md) — すべての npm パッケージ
- [アーキテクチャ](../foundations/architecture.md) — 各要素の役割と配置
- [比較](../comparison.md) — 代替技術との比較における用語の解説
