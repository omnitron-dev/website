---
sidebar_position: 2
id: "ja/titan/migrations/from-nestjs"
slug: "/ja/docs/titan/migrations/from-nestjs"
title: "NestJS からの移行"
description: "NestJS から Titan への概念ごとの対応関係を示します。"
locale: "ja"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# NestJS からの移行 {#from-nestjs}

NestJS と Titan は、デコレーター駆動でコンテナ中心という共通のアプローチを採用しているため、ほとんどの概念がそのまま対応付けられます。両者の本質的な違いは、Titan が異なる設計判断を下した部分にあります。フレームワークと衝突せずに開発を進められるよう、このページではそれらの違いを明確に説明します。

## 一覧比較 {#at-a-glance}

| NestJS                              | Titan                                              | 備考                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 同じ形式                             |
| `@Injectable()`                     | `@Injectable()`                                    | 同じ                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP ルートではなく RPC コントラクト |
| `@Get()` / `@Post()` など           | `@Public()`                                        | トランスポート非依存の公開           |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 同じ                                 |
| `@Optional()`                       | `@Optional()`                                      | 同じ                                 |
| `@Global()`                         | `@Global()` + DynamicModule 上の `global: true`    | 両方利用可能                         |
| `OnModuleInit`                      | `OnInit`（プロバイダー上の `onInit()`）            | 名前がわずかに異なる                 |
| `OnModuleDestroy`                   | `OnDestroy`（プロバイダー上の `onDestroy()` / `dispose()`） | 名前がわずかに異なる         |
| `OnApplicationBootstrap`            | `@Module` の `onStart(app)` / `app.onStart()`      | モジュール／アプリレベル（プロバイダーではない） |
| `OnApplicationShutdown`             | `@Module` の `onStop(app)` / `app.onStop()`        | モジュール／アプリレベル（プロバイダーではない） |
| `ModuleRef.get()`                   | `app.resolve(Token)` または `container.resolve(Token)` | 同じ考え方                       |
| `DynamicModule`                     | `DynamicModule`                                    | 同じ形式                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 同じパターン                         |
| `HttpException` / `RpcException`    | `TitanError` およびサブクラス                      | 異なる階層構造                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule`（組み込み）                         | 類似しており、複数ソースをマージ     |
| `Logger`                            | `LoggerService`（組み込み、pino ベース）           | 6 段階（`trace`..`fatal` + `silent`）|
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 同じ `@Cron` / `@Interval` パターン  |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | ネイティブのマルチティア（L1/L2）    |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 3 種類のアルゴリズム                 |
| `BullModule` / `BullMQModule`       | `SchedulerModule`（cron）+ `NotificationsModule`（rotif） | 異なる役割分割               |
| ガード（`@UseGuards`）              | `@Auth(...)` または Netron 経由のミドルウェア      | 認証専用のサーフェス                 |
| インターセプター                    | RPC ミドルウェア（呼び出しごと）+ DI ミドルウェア（解決ごと） | 2 つの明確に分かれたレイヤー |
| パイプ（`@UsePipes`）               | クラスレベルの `@Contract(...)`（RPC 入力の自動バリデーション）/ `ValidationMiddleware` を伴う `@Validate` | `class-validator` ではなく Zod スキーマ |
| フィルター（`@UseFilters`）         | エラークラス階層 + ミドルウェア                    | エラーはイベントではなく値           |

## 最大の違い — コントローラーとサービス {#the-biggest-delta--controllers-vs-services}

最も大きな意識の切り替えが必要なのはこの点です。NestJS のコントローラーは HTTP を意識した設計（`@Get`、`@Post`、`@Param`、`@Body`）になっています。一方、Titan の `@Service` は**トランスポート非依存**です。同じサービスクラスに HTTP、WebSocket、TCP、Unix のいずれからでもアクセスでき、フレームワークが同じメソッド本体へディスパッチします。

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL やパラメーターのマッピングはもはやコントラクトの一部ではありません。クライアントは `users.findById('u_42')` を直接呼び出し、ワイヤーフォーマットの扱いはフレームワークに任せます。

→ コントラクトの完全な仕様については、[Netron / サービス](../netron/services.md)を参照してください。

## ライフサイクルフック {#lifecycle-hooks}

| NestJS インターフェース      | Titan での相当機能                                     | 発火タイミング                          |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit`（`@Injectable` / `@Service` 上の `onInit()`） | 生成後、起動前                          |
| `OnApplicationBootstrap`     | `@Module` の `onStart(app)` / `app.onStart()`          | プロバイダーの `onInit` 完了後          |
| `OnApplicationShutdown(sig)` | `@Module` の `onStop(app)` / `app.onStop()`            | `app.stop()` 時（最初に `app.onStop()`、次にプロバイダーの `onDestroy()`、続いて逆順でモジュールの `onStop()`） |
| `OnModuleDestroy`            | `OnDestroy`（プロバイダー上の `onDestroy()` / `dispose()`） | `app.stop()` 時、`app.onStop()` の後かつモジュールの `onStop(app)` の**前** |

Nexus DI が `onInit()` および `onDestroy()` / `dispose()` を呼び出すのは `@Injectable()` / `@Service()` プロバイダーに対してのみである点にご注意ください。`onStart(app)` と `onStop(app)` は `@Module` クラスに配置するか、`app.onStart()` / `app.onStop()` コールバックとして登録してください。モジュールの `onStop(app)` と `app.onStop(() => ...)` のいずれも `ShutdownReason` を受け取りません。シャットダウン理由が必要な場合は、`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` を購読してください。

→ [アプリケーション / ライフサイクル](../application/lifecycle.md)

## バリデーション — class-validator → Zod {#validation--class-validator--zod}

NestJS では一般的に `class-validator` + `class-transformer` が使われます。

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan では Zod（`@omnitron-dev/titan/validation` から再エクスポート）を使用します。

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

スキーマ**そのもの**が型になります。別の DTO クラスも、デコレーターの羅列も不要で、`z.infer` によって正確なコンパイル時型が得られます。

→ [バリデーション / コントラクト](../validation/contracts.md)

## エラー処理 — 例外フィルター → 型付きエラー {#errors--exception-filters--typed-errors}

NestJS ではフィルターを使って例外を捕捉します。

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan では、エラーは型付きの `TitanError` 値であり、フレームワークが `code`、`httpStatus`、`details` を保持したままワイヤー上でシリアライズします。

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

フィルタークラスは不要です。エラークラスそのものがワイヤーコントラクトになります。

→ [エラー](../errors/overview.md)

## DI スコープ {#di-scopes}

| NestJS スコープ    | Titan での相当機能（Nexus） |
| ------------------ | --------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`           |
| `Scope.REQUEST`    | `Scope.Request`             |
| `Scope.TRANSIENT`  | `Scope.Transient`           |
| （相当機能なし）   | `Scope.Scoped`              |

さらに、Titan には[コンテキストインジェクション](../di/contextual-injection.md)があります。これは 1 つのトークンに対して複数のプロバイダーを定義し、リクエストコンテキストに応じて選択する仕組みです。NestJS のリクエストスコーププロバイダーに最も近い機能ですが、テナント別、フィーチャーフラグ別、環境別など、より幅広い用途に対応します。

## ガードとミドルウェア {#guards--middleware}

NestJS の場合:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan の場合:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

あるいは RPC ミドルウェアをグローバルに登録します。ミドルウェアは、HTTP サーバーの `MiddlewarePipeline` に登録するプレーンな `(ctx, next)` 関数です（`netron.use()` はありません）。認証は HTTP サーバーによってすでに組み込まれており、残りはアプリケーションのブートストラップ時に追加します。

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / ミドルウェア](../netron/middleware.md) および [Netron / 認証](../netron/authentication.md)

## モジュールヘルパー {#module-helpers}

NestJS にはテスト用に `Test.createTestingModule()` などのヘルパーがあります。Titan でモジュールによってすでに登録されているプロバイダーを上書きするには、`app.start()` の前に `app.register(token, def, { override: true })` を呼び出すか、テストモジュール、または `@omnitron-dev/testing/titan` の `createTestModule` を使用します（`Application.create({ providers })` は `{ override: true }` なしでルートプロバイダーを追加するため、`modules` で登録済みのトークンに対しては `DuplicateRegistrationError` をスローする点にご注意ください）。

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [テスト / DI オーバーライド](../testing/di-overrides.md)

## 推奨される移行順序 {#migration-order--recommended}

1. **ブートストラップ。** エントリーポイントを `Application.create` に移行し、既存プロバイダーは `providers: [[TOKEN, { useValue: ... }]]` でブリッジします。
2. **1 つのモジュールから着手。** 影響の小さい機能モジュールを選び、コントローラーを `@Service` に、DTO を Zod に、ガードを `@Auth` に変換します。
3. **ライフサイクル。** `OnModuleInit` を `OnInit` に書き換えるなど、ライフサイクルフックを移行します。
4. **エラー処理。** `HttpException` のインスタンスを `Errors` 名前空間に置き換えます。
5. **設定とロギング。** `@nestjs/config` と `Logger` を削除します。組み込みの相当機能が自動的に読み込まれます。
6. **モジュール単位で反復。** 一括置換ではなくストラングラーパターンで段階的に進めます。

## Titan に移行するメリット {#what-you-gain}

- **トランスポート非依存の RPC。** ハンドラーを重複させることなく、同じサービスを HTTP / WS / TCP / Unix 上で公開できます。
- **ネイティブの時系列メトリクス。** `prom-client` は不要で、組み込みのストレージバックエンドが用意されています。
- **エンドツーエンドの型付きエラー。** 単なる生のステータスコードではなく、`code`、`httpStatus`、`details` を保持した型付きの `TitanError` インスタンスとしてエラーが伝播します。
- **オプショナルなモジュールパッケージ。** 選択したモジュールとその宣言済み依存関係だけをインストールできます。ロギング、バリデーション、トランスポート自体は Titan コアに含まれています。

## 異なる点（優劣ではなく設計上の違い） {#whats-different-not-better-or-worse-just-different}

- **バリデーションは `class-validator` ではなく Zod。** コードベースにクラスデコレーターを多用した DTO が大量にある場合、書き換えには相応の作業が発生します。
- **`@Get('/path')` のようなセマンティクスはない。** RPC ファーストの設計とは、URL ルートではなくサービスメソッド単位で考えることを意味します。
- **`OnApplicationShutdown(signal)` → `@Module` の `onStop(app)` / `app.onStop(() => …)`（理由の引数はなく、`{ reason, details }` を得るには `ApplicationEvent.ShutdownStart` を購読）。** API がわずかに異なります。

## 関連項目 {#see-also}

- [コンセプト / 設計原則](../concepts/design-principles.md)
- [レシピ / API サービススタック](../recipes/api-service.md) — 標準的な NestJS REST API に相当する Titan での構成
