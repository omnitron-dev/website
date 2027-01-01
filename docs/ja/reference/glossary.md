---
sidebar_position: 2
id: "ja/reference/glossary"
slug: "/ja/docs/reference/glossary"
title: "用語集"
description: "スタック全体で使用されるすべての用語と相互参照をまとめています。"
locale: "ja"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# 用語集 {#glossary}

スタック全体で使用される用語の一覧です。相互参照が付いており、クリックすると詳細ページへ移動できます。

## A {#a}

**Application** — `Application.create(module, options)` によって作成されるルートの Titan オブジェクトです。DI コンテナ、Netron トランスポート、およびライフサイクルフックを所有します。
→ [Application](../titan/application)

**`@Auth(opts)`** — ロール、パーミッション、ポリシーによって Netron RPC 呼び出しをゲート制御する `@omnitron-dev/titan/decorators` のメソッドデコレータです。例: `@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` では、別途 `@RequireAuth` / `@RequireRole` デコレータが提供されています。）
→ [Netron 認証](../titan/netron/authentication.md)

**`AuthenticationClient`** — ブラウザ側の認証状態マネージャー（`@omnitron-dev/netron-browser` 提供）です。トークンの保存、自動リフレッシュ、タブ間の同期を行います。
→ [netron-browser 認証](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` に組み込まれたワーカープールスケーラーです。CPU / キュー深度 / メモリに基づいて `instances` を調整します。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — リトライ試行間の指数関数的遅延です。`computeBackoff()` が共通プリミティブです。

**`BackendPool`** — マルチバックエンド RPC クライアントです。サービス名のパターンによって異なる Netron サーバーへ呼び出しをルーティングします。
→ [マルチバックエンド](../frontend/netron/multi-backend.md)

**Block** — `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>` などの高レベルな Prism コンポジットです。
→ [Prism ブロック](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` をエクスポートするアプリごとのエントリポイントです。オーケストレーターはこれをインポートしてアプリのプロセス構成（トポロジ）を把握します。
→ [設定](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` における `[service, method, args]` のキャッシュキーです。`args` は深い等価性（deep-equal）で比較されます。

**`@Cacheable`** — `titan-cache` でメソッドの戻り値をメモ化します。

**`cuid`** — 衝突耐性のある URL セーフな ID ジェネレーターです。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — N 回連続して失敗するとトリップ（遮断）し、クールダウン期間中はフェイルファストします。1 回のプローブで半開状態（half-open）になります。
→ [ブラウザクライアント / Fluent HTTP インターフェース](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 1 つのフォークでブートストラップ全体をエンドツーエンドで実行するアプリごとの起動モードです。**module-worker mode** と対比されます。

**Cluster** — リーダー選出と状態レプリケーションを備えた Omnitron デーモンのセットです。**fleet**（リーダー選出なし）とは異なります。
→ [クラスタ + フリート](../omnitron/cluster.md)

**`cnf.fp`** — HMAC を介して短命なアクセストークンを長命なリフレッシュトークン ID に紐付ける JWT クレームです。リフレッシュチェーンがローテーションされると、アクセストークンを即座に無効化します。

**Codegen** — サーバーとクライアント間の変換ステップです（例: OpenAPI → TS、protobuf → TS）。このスタックではコード生成を**一切**使用しません。

**Container** — プロバイダーを解決してキャッシュする DI レジストリです。Nexus プリミティブ上に構築されています。

**Container identity check** — アプリのモジュールによってインポートされた `Container` クラスが、デーモンのものと物理的に同一のクラスであることを保証する起動時ガードです。バージョンが異なる場合、不可解な障害ではなく明示的なエラーを発生させます。

**Contextual injection** — 同一の DI トークンに対して、リクエストコンテキストごとに異なるプロバイダーを選択する仕組みです（マルチテナント、マルチ環境向け）。

**Contract** — TypeScript のサービスインターフェースです。サーバーとクライアント間のコントラクト（契約）となります。

## D {#d}

**Daemon** — 長時間稼働する Omnitron スーパーバイザープロセスです。常時稼働しており、それ以外（CLI、Web アプリ）はすべて一時的なプロセスです。
→ [デーモン](../omnitron/daemon.md)

**Decorator** — `@Service`、`@Public`、`@Inject` などの TypeScript メタデータ構文です。DI および Netron の文法を駆動します。
→ [デコレータカタログ](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 内でエコシステム（アプリ、スタック、インフラ、スーパービジョン）を宣言する関数です。

**`defineSystem(definition)`** — アプリごとの `bootstrap.ts` 内でプロセス構成（`IProcessEntry[]`）を宣言する関数です。

**DI** — 依存性注入（Dependency Injection）です。コンテナはコンストラクタまたは `@Inject(token)` で宣言された依存関係を解決します。

**Discovery** — サービスディスカバリのプリミティブ（`titan-discovery`）です。ハートビートを備えた Redis バックエンドのレジストリであり、マルチポッドに対応しています。

**DLQ** — デッドレターキュー（Dead-Letter Queue）です。失敗した通知は手動検査のためにここへ送られます。

**DTO** — データ転送オブジェクト（Data Transfer Object）です。RPC メソッドによって返される型付きの構造です。

## E {#e}

**Ecosystem** — 最上位のプロジェクト設定（`omnitron.config.ts`）です。アプリ、スタック、スーパービジョン、インフラを一覧で定義します。

**Edge** — ユーザーの近くで短命なリクエストを処理するために設計されたランタイムです（Cloudflare Workers、Deno Deploy）。Omnitron デーモンは非対応（Node 専用）です。

**Event-bus** — サービス間でのイベント配信です。`titan-events` はプロセス内バスを提供し、`titan-notifications` はプロセス間の永続的な配信を追加します。

## F {#f}

**Fan-out architecture** — 本番構成のアーキテクチャで、JWT と Redis セッションレジストリを共有する 1 つのアイデンティティアプリ + N 個の専門アプリで構成されます。

**`<Field>`** — Prism の RHF バインド済みフォームフィールド名前空間（`Field.Text`、`Field.Select` など）です。`zodResolver` やオプションの `<SchemaProvider>` ローカライズ済みバリデーションビルダーと組み合わせて使用します。

**Fleet** — エイリアスでアドレス指定されるリモートデーモンのインベントリです。**cluster**（リーダー選出を追加）とは別個の概念です。

**`forFeature(...)`** — `forRoot` の後に機能ごとの追加設定（リポジトリ、インジケーター、名前付きクライアント）を追加するモジュールファクトリです。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 最上位のモジュールファクトリです。同期設定と非同期設定に対応します。

**`forWorker(...)`** — ワーカーポッド向け（プロデューサーポッドと対比）の `titan-notifications` 固有のファクトリです。

## G {#g}

**Gateway** — Omnitron にバンドルされている OpenResty/Lua リバースプロキシです。スタックごとにプロビジョニングされ、Lua メンテナンスモードをサポートします。

**Glossary** — このページです。

## H {#h}

**Health probe** — サービスのステータスを返す Live/Ready チェックです。`titan-health` インジケーターによって動作します。

**Hook** — `IAppDefinition` / `IProcessEntry` で宣言されるライフサイクルコールバック（`beforeStart`、`afterStart`、`onHealthCheck` など）です。

## I {#i}

**Infrastructure subsystem** — Postgres / Redis / S3 / カスタムコンテナ向けの Omnitron の宣言的プロビジョナーです。
→ [インフラストラクチャ](../omnitron/infrastructure.md)

**`@Inject(token)`** — トークンベース解決のためにパラメータまたはプロパティをマークする DI デコレータです。

**`@Injectable()`** — クラスを DI でインスタンス化可能としてマークするクラスデコレータです。

**`IProcessEntry`** — `defineSystem` 内のプロセスごとの仕様です。正確に 1 つのフォーク（`instances > 1` の場合は N 個）になります。

## J {#j}

**JWKS** — JSON Web Key Set です。RS256 JWT の検証に使用される公開鍵で、URL によってローテーションされます。

**JWT** — JSON Web Token です。デフォルトの認証クレデンシャルです。

## K {#k}

**Kb** — `omnitron kb mcp` を支えるナレッジベースフレームワークです。
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` に同梱されている Kysely + プラグイン群で、RLS、論理削除（soft-delete）、タイムスタンプ、監査ログを提供します。

## L {#l}

**L1 / L2 cache** — 2 階層キャッシュです。L1 はプロセス内（LRU/LFU）、L2 は Redis（永続）に配置されます。

**Leader election** — クラスターモード用の PostgreSQL リースベースのコーディネーションです（`discovery: 'postgres'`、`leaseTtlMs` のデフォルトは 15 秒、`heartbeatInterval` のデフォルトは 2 秒）。

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` の流れです（プロバイダーでは `onInit`/`onDestroy`、`@Module` クラスおよび `Application` フックでは `onStart`/`onStop` が使用されます）。

**Logger** — pino ベースの構造化ロガーで、組み込みモジュールです。

**Lua maintenance flag** — Redis 内のゲートウェイレベルのトグルです。切り替えると、再起動なしでメンテナンスページとともに 503 を返します。

**Lumen** — ドキュメントコンパイラおよびパブリッシングシステムです（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概要](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol です。AI エージェントがツールを検出して呼び出すための標準規格です。Omnitron の MCP サーバーは 62 個の型付きツール（51 個のデーモンツール + 11 個の KB ツール）を公開します。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — バイナリシリアライゼーション形式です。Netron のデフォルトのワイヤフォーマットであり、Date / Map / Set / BigInt / Error を保持します。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — プラグイン可能な呼び出しごとのフックです。pre-request / post-response / error の 3 つのステージがあります。
→ [ミドルウェア](../frontend/netron/middleware.md)

**Module** — 構成の単位です。`@Module({...})` を付与したクラスで、providers + imports + exports を宣言します。

**Module-worker mode** — 各 `IProcessEntry` がそのプロセスのモジュールファイルのみをインポートする独立したフォークとなる、アプリごとの起動モードです。**classic mode** と対比されます。

## N {#n}

**Nexus** — Titan が使用するカスタム DI コンテナです。クラストークンベースであり、コンテキスト注入（contextual injection）をサポートします。

**Netron** — Titan の RPC プレーンです。同一の `@Service` を 4 つのトランスポート上で利用できます。 → [Netron](../titan/netron)

**Node** — Node.js プロセス、またはフリートノード（マシン）のいずれかを指します。文脈によって区別されます。

**`NodeInfo`** — ディスカバリのノードごとのメタデータです（ID、アドレス、サービス、タイムスタンプ）。

## O {#o}

**`OmnitronDaemon`** — デーモンの主要な RPC サービスです。start / stop / restart / scale / inspect / watch など 32 個のメソッドを備えています。
→ [サービスリファレンス](../omnitron/services-reference.md)

**Operator** — CLI / コンソール / MCP を通じてプラットフォームを操作する人間またはエージェントです。また、中間の RBAC ロール（`viewer < operator < admin`）も指します。

**Orchestrator** — アプリごとの起動を処理するデーモン内のサブシステムです（ブートストラップローダー、ts-compiler、file-watcher、dependency-resolver など）。
→ [オーケストレーター](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices 負荷分散です。ランダムに 2 つのワーカーを選び、負荷の少ない方にディスパッチすることで準最適な負荷分散を実現します。

**PaaS** — Platform-as-a-Service です（Fly.io / Railway / Render）。

**`@PostConstruct`** / **`@PreDestroy`** — メソッドに付与するライフサイクルデコレータです。

**`@Process()`** — クラスを `titan-pm` ワーカープロセスとしてマークします。

**`@Public()`** — Netron 上でメソッドを公開する（core）、認証バイパスマーカー（titan-auth）、ワーカー IPC マーカー（titan-pm）として機能します。3 つの異なる効果を持つデコレータであり、インポート元によって区別されます。

**Pillar** — スタックの最上位レイヤーです（Titan、Netron、Prism、Lumen、Omnitron）。

**`<PrismProvider>`** — Prism コンポーネントのルートプロバイダーです。MUI テーマやスナックバーなどをセットアップします。

## Q {#q}

**Query cache** — QueryCache 上に構築された netron-react の React 対応キャッシュです。`useQuery` / `useMutation` を支えます。

## R {#r}

**RBAC** — ロールベースアクセス制御（Role-Based Access Control）です。viewer、operator、admin の 3 つの組み込みロールがあります。

**Reconciler** — インフラストラクチャサブシステムのループ処理です。宣言されたサービスと実際のコンテナを比較し、作成 / 再作成 / 再起動 / 削除を行います。

**RLS** — 行レベルセキュリティ（Row-Level Security）です。Postgres の機能であり、`titan-database` の Kysera プラグインが SQL レイヤーでテナント分離を強制します。

**Route** — RPC においては存在しません（URL ではなくサービスがメソッドを所有します）。Web アプリにおいては react-router-dom のパスを指します。

## S {#s}

**Sandbox** — コンテキストごとに分離された DI スコープです。マルチテナントのリクエスト処理に使用されます。

**Schema-aware form** — Prism の `<SchemaProvider>` + `<Field>` パターンです。スキーマが入力タイプ、必須項目、制約を駆動します。

**Service** — `@Service('name@version')` を付与したクラスです。Netron 経由で `@Public()` メソッドを公開します。

**Service descriptor** — サービスのランタイムメタデータです（名前、バージョン、メソッド、スキーマ）。`getServiceDescriptor` によって返されます。

**Session** — ユーザー認証セッションです。ID は Redis の `omni:session:{sid}` 配下に保存され、削除によって即座に失効させることができます。

**Stack** — プロジェクト内の名前付き環境（dev / staging / prod）です。それぞれ独自のインフラオーバーライドを持つことができます。

**Stale-while-revalidate** — 古いデータを返しつつバックグラウンドで更新するキャッシュ戦略です。`titan-cache` にはこの名前のオプションが宣言されていますが、現在の実装では使用されていません。

## T {#t}

**TTL** — 有効期間（Time-to-live）です。キャッシュエントリ、セッションレコード、ディスカバリのハートビートに使用されます。

**`titan-X`** — 個別にインストール可能な公式ワークスペースパッケージです（例: `titan-auth`、`titan-cache`）。

**Topology** — プロセス間サービスメッシュを制御するプロセスごとの `expose` / `access` 宣言です。

**Transport** — ワイヤフォーマットです。Netron は HTTP、WS、TCP、Unix の 4 つを扱います。

**Tutorial** — 6 ステップのウォークスルーです。
→ [チュートリアル](../tutorial)

## U {#u}

**Unix socket** — ローカル IPC メカニズムです。Omnitron デーモンのデフォルト管理プレーン（`~/.omnitron/daemon.sock`）です。

**Uptime bar** — Web アプリにおけるノードごとの 90 日間の緑/黄/赤の稼働状況ビジュアライゼーションです。

## V {#v}

**`@Validate({ input: schema })`** — メソッド本体の前に zod スキーマを実行するデコレータです。不正な入力は `Errors.validation` をスローします。

**Viewer** — 最下位の RBAC ロールです。読み取り専用で、list / inspect / status / metrics / health / logs のみ操作可能です。

## W {#w}

**WAL** — Write-Ahead Log（先行書き込みログ）。`titan-telemetry-relay` が永続バッファリングのために使用します。

**Worker pool** — P2C ロードバランシングを備えたマルチインスタンスのプロセスグループです。`titan-pm` によって管理されます。

## Z {#z}

**Zod** — スキーマライブラリです。バリデーション、設定、コントラクト型のために全体で使用され、`@omnitron-dev/titan/validation` から再エクスポートされます。

**Zero codegen** — このスタックを特徴づける性質です。サーバーとクライアント間に生成コードはなく、TypeScript コンパイラのみが信頼できる唯一の情報源（Single Source of Truth）となります。

## 関連項目 {#see-also}

- [パッケージリファレンス](./packages.md) — すべての npm パッケージ
- [アーキテクチャ](../foundations/architecture.md) — 各要素の役割と配置
- [比較](../comparison.md) — 代替技術との文脈における用語の位置づけ
