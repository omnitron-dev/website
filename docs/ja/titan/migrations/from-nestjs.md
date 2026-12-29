---
sidebar_position: 2
id: "ja/titan/migrations/from-nestjs"
slug: "/ja/docs/titan/migrations/from-nestjs"
title: "NestJS からの移行"
description: "NestJS から Titan への概念ごとの対応関係。"
locale: "ja"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# NestJS からの移行 {#from-nestjs}

NestJS と Titan は、デコレーター駆動かつコンテナ中心のアプローチを共有しているため、ほとんどの概念がそのまま対応します。実際の違いが生じるのは、Titan が意図的に異なる設計判断を下している箇所です。このページでは、フレームワークと衝突せずに移行できるよう、それらの相違点を明示的に解説します。

## 概要 {#at-a-glance}

| NestJS | Titan | 備考 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()` | `@Module()` | 同じ形式 |
| `@Injectable()` | `@Injectable()` | 同じ |
| `@Controller()` | `@Service({ name, version })` | HTTP ルートではなく RPC コントラクト |
| `@Get()` / `@Post()` など | `@Public()` | トランスポート非依存の公開設定 |
| `@Inject(TOKEN)` | `@Inject(TOKEN)` | 同じ |
| `@Optional()` | `@Optional()` | 同じ |
| `@Global()` | `@Global()` + DynamicModule の `global: true` | 両方利用可能 |
| `OnModuleInit` | `OnInit`（プロバイダー上の `onInit()`） | 名前がわずかに異なる |
| `OnModuleDestroy` | `OnDestroy`（プロバイダー上の `onDestroy()` / `dispose()`） | 名前がわずかに異なる |
| `OnApplicationBootstrap` | `@Module` の `onStart(app)` / `app.onStart()` | モジュール / アプリレベル（プロバイダーではない） |
| `OnApplicationShutdown` | `@Module` の `onStop(app)` / `app.onStop()` | モジュール / アプリレベル（プロバイダーではない） |
| `ModuleRef.get()` | `app.resolve(Token)` または `container.resolve(Token)` | 同じ考え方 |
| `DynamicModule` | `DynamicModule` | 同じ形式 |
| `forRoot / forRootAsync` | `forRoot / forRootAsync` | 同じパターン |
| `HttpException` / `RpcException` | `TitanError` およびサブクラス | 階層構造が異なる |
| `ConfigModule` (`@nestjs/config`) | `ConfigModule`（組み込み） | 類似、マルチソースのマージに対応 |
| `Logger` | `LoggerService`（pino ベースの組み込み機能） | 6 段階（`trace`..`fatal` + `silent`） |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`) | 同じ `@Cron` / `@Interval` パターン |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`) | ネイティブのマルチティア（L1/L2） |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`) | 3 種類のアルゴリズム |
| `BullModule` / `BullMQModule` | `SchedulerModule`（cron）+ `NotificationsModule`（rotif） | 分割方法が異なる |
| ガード（`@UseGuards`） | `@Auth(...)` または Netron 経由のミドルウェア | 認証専用のインターフェース |
| インターセプター | RPC ミドルウェア（呼び出しごと）+ DI ミドルウェア（解決ごと） | 2 つの独立したレイヤー |
| パイプ（`@UsePipes`） | `@Validate({ input: schema })` / `@Contract(...)` | class-validator ではなく Zod スキーマ |
| フィルター（`@UseFilters`） | エラークラス階層 + ミドルウェア | エラーはイベントではなく値として扱われる |

## 最大の違い — コントローラーとサービス {#the-biggest-delta--controllers-vs-services}

最大の思考の切り替えが必要になる点として、NestJS のコントローラーは HTTP を意識した設計（`@Get`、`@Post`、`@Param`、`@Body`）になっています。一方、Titan の `@Service` は**トランスポート非依存**です。同じサービスクラスに対して HTTP、WebSocket、TCP、Unix のいずれからでも到達でき、フレームワークはトランスポートに関係なく同じメソッド本体にディスパッチします。

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL やパラメーターのマッピングはもはやコントラクトの一部ではありません。クライアントは `users.findById('u_42')` を直接呼び出し、ワイヤーフォーマットはフレームワークが処理します。

→ コントラクトの完全なセマンティクスについては、[Netron / サービス](../netron/services.md)を参照してください。

## ライフサイクルフック {#lifecycle-hooks}

| NestJS のインターフェース | Titan の同等機能 | 発火タイミング |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit` | `OnInit`（`@Injectable` / `@Service` 上の `onInit()`） | インスタンス生成後、起動前 |
| `OnApplicationBootstrap` | `@Module` の `onStart(app)` / `app.onStart()` | プロバイダーの `onInit` 完了後 |
| `OnApplicationShutdown(sig)` | `@Module` の `onStop(app)` / `app.onStop()` | `app.stop()` 時（逆順で実行） |
| `OnModuleDestroy` | `OnDestroy`（プロバイダー上の `onDestroy()` / `dispose()`） | DI コンテナの最終破棄フェーズ |

Nexus DI が `onInit()` および `onDestroy()` / `dispose()` を呼び出すのは `@Injectable()` / `@Service()` プロバイダーに対してのみである点にご注意ください。`onStart(app)` と `onStop(app)` は `@Module` クラスに配置するか、`app.onStart()` / `app.onStop()` コールバックとして登録してください。モジュールの `onStop(app)` および `app.onStop(() => ...)` はいずれも `ShutdownReason` を受け取りません。シャットダウン理由が必要な場合は、`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` を購読してください。

→ [アプリケーション / ライフサイクル](../application/lifecycle.md)

## バリデーション — class-validator → Zod {#validation--class-validator--zod}

NestJS では一般的に `class-validator` + `class-transformer` を使用します。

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

スキーマ**そのもの**が型になります。個別の DTO クラスや大量のデコレーターは不要で、`z.infer` によってコンパイル時の正確な型が得られます。

→ [バリデーション / コントラクト](../validation/contracts.md)

## エラー — 例外フィルター → 型付きエラー {#errors--exception-filters--typed-errors}

NestJS ではフィルターを使って例外を捕捉します。

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan ではエラーは値として扱われ、フレームワークがクラス情報を保ったままネットワーク越しにシリアライズします。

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

| NestJS のスコープ | Titan の同等機能（Nexus） |
| ------------------ | ------------------------ |
| `Scope.DEFAULT` | `Scope.Singleton` |
| `Scope.REQUEST` | `Scope.Request` |
| `Scope.TRANSIENT` | `Scope.Transient` |
| （該当なし） | `Scope.Scoped` |

さらに Titan には[コンテキストインジェクション](../di/contextual-injection.md)があります。これは 1 つのトークンに対して複数のプロバイダーを登録し、リクエストコンテキストに応じて選択する仕組みです。NestJS のリクエストスコーププロバイダーに最も近い機能ですが、より幅広い用途（テナントごと、フィーチャーフラグごと、環境ごと）に対応できます。

## ガード / ミドルウェア {#guards--middleware}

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

あるいは RPC ミドルウェアをグローバルに登録します。ミドルウェアは、HTTP サーバーの `MiddlewarePipeline` に登録するプレーンな `(ctx, next)` 関数です（`netron.use()` は存在しません）。HTTP サーバー側で認証はすでに組み込まれており、アプリブートストラップで残りの処理を追加します。

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / ミドルウェア](../netron/middleware.md) および [Netron / 認証](../netron/authentication.md)

## モジュールヘルパー {#module-helpers}

NestJS にはテスト用に `Test.createTestingModule()` などのヘルパーがあります。Titan でプロバイダーを上書きするには、それを**最後**に登録します。`Application.create` に `providers` タプル配列を渡すと、各エントリはモジュール自身のプロバイダーの後にワイヤリングされるため、同じトークンに対する最後の登録が優先されます。

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:                 [UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

→ [テスト / DI のオーバーライド](../testing/di-overrides.md)

## 移行の順序 — 推奨手順 {#migration-order--recommended}

1. **ブートストラップ:** エントリーポイントを `Application.create` に移し、既存のプロバイダーを `providers: [[TOKEN, { useValue: ... }]]` 経由でブリッジします。
2. **1 つのモジュールから着手:** 影響の小さい機能モジュールを選び、コントローラー → `@Service`、DTO → Zod、ガード → `@Auth` の順に変換します。
3. **ライフサイクル:** `OnModuleInit` → `OnInit` のように名称を変更します。
4. **エラー:** `HttpException` インスタンスを `Errors` 名前空間のものに置き換えます。
5. **設定 / ロギング:** `@nestjs/config` と `Logger` を削除します。組み込みの同等機能が自動的に読み込まれます。
6. **モジュール単位で反復:** 一括移行（ビッグバン方式）ではなく、ストラングラーフィグパターンで段階的に進めます。

## 得られるメリット {#what-you-gain}

- **トランスポート非依存の RPC:** ハンドラーを重複させることなく、同じサービスを HTTP / WS / TCP / Unix 越しに公開できます。
- **ネイティブの時系列メトリクス:** prom-client は不要で、組み込みのストレージバックエンドを利用できます。
- **エンドツーエンドの型付きエラー:** エラーはステータスコードではなくクラスとして伝搬されます。
- **オプショナルなモジュールパッケージ:** 選択したモジュールとその宣言された依存関係だけをインストールできます。Titan コア自体にロギング、バリデーション、トランスポートが含まれています。

## 異なる点（優劣ではなく設計の違い） {#whats-different-not-better-or-worse-just-different}

- **バリデーションは class-validator ではなく Zod:** デコレーターを多用した DTO クラスがコードベースに大量にある場合、書き換えには相応の作業量が発生します。
- **`@Get('/path')` セマンティクスの廃止:** RPC ファーストの設計では、URL ルートではなくサービスメソッドを基準に考えることになります。
- **`OnApplicationShutdown(signal)` → `@Module` の `onStop(app)` / `app.onStop(() => …)`（理由引数はなく、`{ reason, details }` を取得するには `ApplicationEvent.ShutdownStart` を購読する）:** API の設計がわずかに異なります。

## 関連項目 {#see-also}

- [コンセプト / 設計原則](../concepts/design-principles.md)
- [レシピ / API サービススタック](../recipes/api-service.md) — 典型的な NestJS REST API に相当する Titan の構成例
