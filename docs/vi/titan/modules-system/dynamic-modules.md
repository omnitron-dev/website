---
sidebar_position: 2
id: "vi/titan/modules-system/dynamic-modules"
slug: "/vi/docs/titan/modules-system/dynamic-modules"
title: "Module động"
description: "Các module nhận cấu hình — forRoot, forFeature và các async factory."
locale: "vi"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# Module động {#dynamic-modules}

Module động là một module được tạo ra bởi một hàm. Hãy sử dụng chúng khi các provider của module phụ thuộc vào cấu hình do bên gọi cung cấp.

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

Một `DynamicModule` là một giá trị tại runtime; decorator tĩnh `@Module({})` trên class chỉ có mặt để class được nhận diện là một module.

## `forRoot` so với `forFeature` {#forroot-vs-forfeature}

Một quy ước được áp dụng rộng rãi:

- **`forRoot(options)`** — được gọi một lần cho mỗi ứng dụng, trong module gốc. Cấu hình module trên phạm vi toàn cục.
- **`forFeature(options)`** — được gọi nhiều lần. Trả về một phần dành riêng cho tính năng, giới hạn phạm vi trong module import nó.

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

Không phải module động nào cũng cần cả hai. Chỉ riêng `forRoot` là đủ cho hầu hết các trường hợp.

## Module động bất đồng bộ — `forRootAsync` {#async-dynamic-modules--forrootasync}

Sử dụng khi bản thân cấu hình đến từ các nguồn bất đồng bộ (một dịch vụ cấu hình từ xa, trình quản lý bí mật, hoặc tệp cấu hình theo môi trường):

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

`useFactory` được gọi một lần trong quá trình khởi động (bootstrap) với các dependency trong `inject` đã được phân giải. Bất cứ giá trị gì nó trả về sẽ trở thành giá trị được gắn cho `CACHE_OPTIONS`.

## Module toàn cục {#global-modules}

Việc đặt `global: true` trên một `DynamicModule` sẽ giúp các export của nó hiển thị với mọi module trong ứng dụng mà không cần khai báo `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Hãy sử dụng có chừng mực — module toàn cục dành cho hạ tầng của framework (`ConfigModule`, `LoggerModule`). Các module nghiệp vụ nên yêu cầu import tường minh.

## Kết hợp tùy chọn qua các lời gọi `forRoot` {#composing-options-across-forroot-calls}

Một số module cần kết hợp nhiều cấu hình (ví dụ: nhiều JWT secret, nhiều kết nối cơ sở dữ liệu). Mẫu thiết kế là gọi `forRoot` một lần, `forFeature` nhiều lần:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Phần triển khai thường sẽ:

- `forRoot` đăng ký kết nối *mặc định* và bộ đăng ký kết nối.
- `forFeature` đăng ký một kết nối *bổ sung* vào bộ đăng ký và cung cấp một service có phạm vi theo tính năng sử dụng kết nối đó.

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

Mẫu này có thể mở rộng quy mô: mọi module hệ sinh thái trong `@omnitron-dev/titan-*` đều được xây dựng từ cùng một bộ khung này.

## Các anti-pattern cần tránh {#anti-patterns}

- **Đặt cấu hình trong các hằng số cấp module.** Nếu module của bạn đọc `process.env.X` tại thời điểm nạp tệp, bạn đã đánh mất khả năng tùy biến cấu hình mà module động mang lại. Hãy đọc cấu hình bên trong `forRoot` (để bên gọi có thể ghi đè) hoặc thông qua `ConfigService`.
- **Thay đổi options sau `forRoot`.** Options trở thành một provider dạng `useValue`; chúng bị đóng băng tại thời điểm đăng ký. Để thay đổi cấu hình, hãy sử dụng tính năng nạp lại nóng (hot-reload) của module [Cấu hình](../configuration/overview.md).
- **Trộn lẫn ngữ nghĩa của `forRoot` và `forFeature`.** Nếu module của bạn không cần cấu hình theo phạm vi tính năng, đừng tự tạo thêm `forFeature` — điều đó chỉ làm tăng bề mặt API mà không mang lại lợi ích nào.
