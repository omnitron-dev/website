---
sidebar_position: 2
id: "vi/titan/modules-system/dynamic-modules"
slug: "/vi/docs/titan/modules-system/dynamic-modules"
title: "Module động"
description: "Các module nhận cấu hình — forRoot, forFeature, và các async factory."
locale: "vi"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# Module động {#dynamic-modules}

Module động (dynamic module) là một module được tạo ra bởi một hàm. Hãy sử dụng chúng khi các provider của module phụ thuộc vào cấu hình do bên gọi cung cấp.

## Cấu trúc {#the-shape}

Một module động trả về một descriptor `DynamicModule`:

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

`DynamicModule` là một giá trị tại runtime; decorator tĩnh `@Module({})` trên class chỉ có tác dụng để class đó được nhận diện là một module.

## `forRoot` so với `forFeature` {#forroot-vs-forfeature}

Một quy ước được áp dụng rộng rãi:

- **`forRoot(options)`** — được gọi một lần cho mỗi ứng dụng, trong root module. Cấu hình module ở phạm vi toàn cục.
- **`forFeature(options)`** — được gọi nhiều lần. Trả về một phần cấu hình dành riêng cho tính năng, có phạm vi giới hạn trong module thực hiện import.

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

Không phải module động nào cũng cần cả hai. Chỉ riêng `forRoot` là đã đủ cho hầu hết các trường hợp.

## Module động bất đồng bộ — `forRootAsync` {#async-dynamic-modules--forrootasync}

Sử dụng khi bản thân cấu hình đến từ các nguồn bất đồng bộ (một dịch vụ cấu hình từ xa, trình quản lý secret, hoặc tệp cấu hình theo từng môi trường):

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

Ở phía bên gọi:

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

`useFactory` được gọi một lần trong quá trình khởi động (bootstrap) với các dependency trong `inject` đã được phân giải. Giá trị mà nó trả về sẽ trở thành giá trị được gắn cho `CACHE_OPTIONS`.

## Module toàn cục {#global-modules}

Việc thiết lập `global: true` trên một `DynamicModule` giúp các export của nó hiển thị với mọi module trong ứng dụng mà không cần `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Hãy sử dụng có chừng mực — module toàn cục dành cho hạ tầng của framework (`ConfigModule`, `LoggerModule`). Các domain module nên yêu cầu import tường minh.

## Kết hợp tùy chọn giữa các lần gọi `forRoot` {#composing-options-across-forroot-calls}

Một số module khai báo các tài nguyên có tên cùng nhau trong `forRoot` và gắn các phần dành riêng cho tính năng trong `forFeature`. Đối với `DatabaseModule`, nhiều kết nối có tên được khai báo trong `forRoot({ connections })` (các dialect được hỗ trợ gồm `'postgres'`, `'mysql'`, và `'sqlite'`), trong khi `forFeature([...])` đăng ký các class `@Repository` tương ứng với các kết nối đó:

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

- `forRoot` đăng ký kết nối *mặc định* (cùng bất kỳ kết nối có tên nào) vào registry kết nối.
- `forFeature` đăng ký một kết nối *bổ sung* vào registry và cung cấp một service có phạm vi theo tính năng sử dụng kết nối đó.

## Tự viết một module động {#authoring-a-dynamic-module}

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

Mẫu này có khả năng mở rộng tốt: mọi module hệ sinh thái trong `@omnitron-dev/titan-*` đều được xây dựng từ cùng một bộ khung này.

> **Các helper an toàn kiểu dữ liệu cho provider và module:** `@omnitron-dev/titan/nexus` cũng
> export `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider`, và `ModuleBuilder` / `moduleBuilder` để xây dựng
> các mảng provider có kiểu dữ liệu chặt chẽ và các module động mà không cần viết mã lặp thủ công.

## Các anti-pattern cần tránh {#anti-patterns}

- **Đặt cấu hình trong hằng số cấp module.** Nếu module của bạn đọc `process.env.X` tại thời điểm tải tệp, bạn sẽ đánh mất khả năng cấu hình linh hoạt mà module động mang lại. Hãy đọc cấu hình bên trong `forRoot` (để bên gọi có thể ghi đè) hoặc thông qua `ConfigService`.
- **Thay đổi trực tiếp các tùy chọn sau khi gọi `forRoot`.** Các tùy chọn sẽ trở thành một provider `useValue`; chúng bị đóng băng tại thời điểm đăng ký. Để thay đổi cấu hình, hãy sử dụng tính năng hot-reload của module [Cấu hình](../configuration/overview.md).
- **Trộn lẫn ngữ nghĩa giữa `forRoot` và `forFeature`.** Nếu module của bạn không cần cấu hình theo phạm vi tính năng, đừng tự tạo thêm `forFeature` — điều đó chỉ làm phình bề mặt API mà không mang lại lợi ích gì.
