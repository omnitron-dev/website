---
sidebar_position: 2
id: "vi/titan/modules-system/dynamic-modules"
slug: "/vi/docs/titan/modules-system/dynamic-modules"
title: "Module động"
description: "Các module nhận cấu hình — forRoot, forFeature, factory bất đồng bộ."
locale: "vi"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# Module động {#dynamic-modules}

Module động là một module được tạo ra bởi một hàm. Hãy sử dụng chúng
khi các provider của module phụ thuộc vào cấu hình do bên gọi cung cấp.

## Cấu trúc {#the-shape}

Một module động trả về một bộ mô tả `DynamicModule`:

```typescript
import { type DynamicModule, Module } from '@omnitron-dev/titan';

@Module({})
export class CacheModule {
  static forRoot(options: ICacheOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        { provide: CACHE_OPTIONS, useValue: options },
        CacheService,
      ],
      exports: [CacheService],
      global: false,
    };
  }
}
```

`DynamicModule` là một giá trị tại runtime; decorator tĩnh
`@Module({})` trên class chỉ có mặt để class đó được nhận diện là một
module.

## `forRoot` so với `forFeature` {#forroot-vs-forfeature}

Một quy ước được áp dụng rộng rãi:

- **`forRoot(options)`** — được gọi một lần cho mỗi ứng dụng, trong module gốc.
  Cấu hình module ở phạm vi toàn cục.
- **`forFeature(options)`** — được gọi nhiều lần. Trả về một lát cắt
  dành riêng cho từng tính năng, có phạm vi giới hạn trong module import nó.

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),                                                     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature([UsersRepository]),           // @Repository classes
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

Không phải mọi module động đều cần cả hai phương thức. Trong hầu hết
trường hợp, chỉ riêng `forRoot` là đủ.

## Module động bất đồng bộ — `forRootAsync` {#async-dynamic-modules--forrootasync}

Sử dụng khi bản thân cấu hình đến từ các nguồn bất đồng bộ (một dịch vụ
cấu hình từ xa, trình quản lý secret, hoặc tệp theo từng môi trường):

```typescript
@Module({})
export class CacheModule {
  static forRootAsync(options: IAsyncCacheOptions): DynamicModule {
    return {
      module: CacheModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: CACHE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}
```

Phía bên gọi:

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [CONFIG_SERVICE_TOKEN],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory` được gọi một lần trong quá trình khởi động (bootstrap) với các
dependency trong `inject` đã được phân giải. Giá trị trả về từ hàm này sẽ
trở thành giá trị được gắn với `CACHE_OPTIONS`.

## Module toàn cục {#global-modules}

Thiết lập `global: true` trên `DynamicModule` giúp các thành phần export
của nó khả dụng cho mọi module trong ứng dụng mà không cần `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Hãy sử dụng một cách tiết chế — module toàn cục là hạ tầng của framework
(`ConfigModule`, `LoggerModule`). Các module nghiệp vụ (domain module) nên
yêu cầu import tường minh.

## Kết hợp tùy chọn qua các lời gọi `forRoot` {#composing-options-across-forroot-calls}

Một số module khai báo đồng thời nhiều tài nguyên có tên trong `forRoot`
và gắn kết các lát cắt tính năng trong `forFeature`. Với `DatabaseModule`,
nhiều kết nối có tên được khai báo trong `forRoot({ connections })` (các dialect
được hỗ trợ gồm `'postgres'`, `'mysql'`, và `'sqlite'`), trong khi `forFeature([...])`
đăng ký các class `@Repository` ứng với những kết nối đó:

```typescript
DatabaseModule.forRoot({
  connections: {
    default: { dialect: 'postgres', connection: env.DATABASE_URL },
    reports: { dialect: 'sqlite',   connection: './reports.db' },
  },
})

DatabaseModule.forFeature([UsersRepository])
DatabaseModule.forFeature([ReportsRepository])
```

Phần cài đặt thường hoạt động như sau:

- `forRoot` đăng ký kết nối *mặc định* (và mọi kết nối có tên)
  vào registry kết nối.
- `forFeature` đăng ký một kết nối *bổ sung* vào registry
  và cung cấp một service có phạm vi theo tính năng để sử dụng kết nối đó.

## Viết một module động {#authoring-a-dynamic-module}

Một mẫu chuẩn:

```typescript
import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

export interface IMyModuleOptions {
  apiKey: string;
  timeout?: number;
}

// Hand-write the async-options shape, or use ModuleAsyncOptions from
// '@omnitron-dev/titan/nexus'. There is no IAsyncOptions / createOptionsToken
// export — use createToken<T>(name) for the options token.
export interface IMyModuleAsyncOptions {
  imports?: any[];
  useFactory: (...args: any[]) => IMyModuleOptions | Promise<IMyModuleOptions>;
  inject?: any[];
}

const MY_MODULE_OPTIONS = createToken<IMyModuleOptions>('MyModuleOptions');

@Module({})
export class MyModule {
  static forRoot(options: IMyModuleOptions): DynamicModule {
    return {
      module: MyModule,
      providers: [
        { provide: MY_MODULE_OPTIONS, useValue: options },
        MyService,
      ],
      exports: [MyService],
    };
  }

  static forRootAsync(options: IMyModuleAsyncOptions): DynamicModule {
    return {
      module: MyModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: MY_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        MyService,
      ],
      exports: [MyService],
    };
  }
}

@Injectable()
export class MyService {
  constructor(@Inject(MY_MODULE_OPTIONS) private readonly options: IMyModuleOptions) {}
}
```

Mẫu này mở rộng tốt: mọi module hệ sinh thái trong `@omnitron-dev/titan-*`
đều được xây dựng từ cùng một bộ khung này.

> **Các helper an toàn kiểu cho provider & module:** `@omnitron-dev/titan/nexus` cũng
> export `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider`, và `ModuleBuilder` / `moduleBuilder` để xây dựng
> các mảng provider có kiểu chặt chẽ và module động mà không cần viết boilerplate thủ công.

## Các anti-pattern cần tránh {#anti-patterns}

- **Cấu hình trong hằng số cấp module.** Nếu module của bạn đọc
  `process.env.X` tại thời điểm nạp tệp, bạn đã đánh mất khả năng tùy biến
  cấu hình mà module động mang lại. Hãy đọc cấu hình bên trong `forRoot` (để
  bên gọi có thể ghi đè) hoặc thông qua `ConfigService`.
- **Thay đổi (mutate) options sau khi gọi `forRoot`.** Các tùy chọn trở thành
  một provider `useValue`; chúng bị đóng băng tại thời điểm đăng ký. Để thay
  đổi cấu hình, hãy sử dụng tính năng nạp lại nóng (hot-reload) của module
  [Cấu hình](../configuration/overview.md).
- **Trộn lẫn ngữ nghĩa của `forRoot` và `forFeature`.** Nếu module của bạn
  không cần cấu hình theo phạm vi tính năng, đừng tự tạo thêm `forFeature` —
  điều đó chỉ làm tăng bề mặt API mà không mang lại lợi ích nào.
