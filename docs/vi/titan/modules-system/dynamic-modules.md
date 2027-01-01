---
sidebar_position: 2
id: "vi/titan/modules-system/dynamic-modules"
slug: "/vi/docs/titan/modules-system/dynamic-modules"
title: "Module động"
description: "Các module nhận cấu hình — forRoot, forFeature, factory bất đồng bộ."
locale: "vi"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# Module động {#dynamic-modules}

Module động là module được tạo ra bởi một hàm. Hãy dùng chúng khi
các provider của module phụ thuộc vào cấu hình do bên gọi cung cấp.

## Cấu trúc {#the-shape}

Một module động trả về bộ mô tả `DynamicModule`:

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

`DynamicModule` là một giá trị tại thời điểm chạy; decorator `@Module({})`
tĩnh trên lớp chỉ tồn tại để lớp đó được nhận diện là một
module.

## `forRoot` so với `forFeature` {#forroot-vs-forfeature}

Một quy ước được tuân thủ rộng rãi:

- **`forRoot(options)`** — được gọi một lần cho mỗi ứng dụng, trong module gốc.
  Cấu hình module ở phạm vi toàn cục.
- **`forFeature(options)`** — được gọi nhiều lần. Trả về một phần cấu hình
  dành riêng cho tính năng, giới hạn phạm vi trong module đang import.

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature({ entities: [User, UserSession] }),
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

Không phải module động nào cũng cần cả hai. Chỉ dùng `forRoot` là đủ cho hầu hết
các trường hợp.

## Module động bất đồng bộ — `forRootAsync` {#async-dynamic-modules--forrootasync}

Sử dụng khi bản thân cấu hình đến từ các nguồn bất đồng bộ (dịch vụ
cấu hình từ xa, trình quản lý secret, tệp cấu hình theo từng môi trường):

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
      inject:  [ConfigService],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

`useFactory` được gọi một lần trong quá trình khởi động (bootstrap) với các dependency
`inject` đã được phân giải. Bất cứ giá trị nào nó trả về sẽ trở thành giá trị được gắn
vào `CACHE_OPTIONS`.

## Module toàn cục {#global-modules}

Đặt `global: true` trên một `DynamicModule` giúp các phần được export của nó hiển thị
với mọi module trong ứng dụng mà không cần khai báo `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Hãy sử dụng một cách tiết chế — module toàn cục dành cho hạ tầng của framework
(`ConfigModule`, `LoggerModule`). Các module miền nghiệp vụ nên yêu cầu
import tường minh.

## Kết hợp tùy chọn qua các lần gọi `forRoot` {#composing-options-across-forroot-calls}

Một số module cần sự kết hợp (ví dụ: nhiều JWT secret, nhiều
kết nối cơ sở dữ liệu). Mẫu thiết kế là gọi `forRoot` một lần, và `forFeature`
nhiều lần:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Cách triển khai thường như sau:

- `forRoot` đăng ký kết nối *mặc định* và sổ đăng ký
  kết nối.
- `forFeature` đăng ký một kết nối *bổ sung* vào sổ đăng ký
  và cung cấp một service có phạm vi theo tính năng sử dụng kết nối đó.

## Tự xây dựng một module động {#authoring-a-dynamic-module}

Một mẫu chuẩn mực:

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

> **Các helper cho provider và module an toàn kiểu:** `@omnitron-dev/titan/nexus` cũng
> export `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider`, và `ModuleBuilder` / `moduleBuilder` để xây dựng
> các mảng provider và module động có kiểu chặt chẽ mà không cần viết mã lặp thủ công.

## Các phản mẫu {#anti-patterns}

- **Cấu hình trong hằng số cấp module.** Nếu module của bạn đọc
  `process.env.X` tại thời điểm nạp tệp, bạn đã đánh mất khả năng cấu hình linh hoạt
  mà module động mang lại. Hãy đọc cấu hình bên trong `forRoot` (để bên
  gọi có thể ghi đè) hoặc thông qua `ConfigService`.
- **Thay đổi options sau khi gọi `forRoot`.** Các tùy chọn trở thành một provider
  `useValue`; chúng bị đóng băng tại thời điểm đăng ký. Để thay đổi cấu hình,
  hãy sử dụng tính năng hot-reload của module [Cấu hình](../configuration/overview.md).
- **Trộn lẫn ngữ nghĩa của `forRoot` và `forFeature`.** Nếu module của bạn
  không cần cấu hình theo phạm vi tính năng, đừng tự tạo ra một
  `forFeature` — điều đó chỉ làm tăng bề mặt API mà không mang lại lợi ích nào.
