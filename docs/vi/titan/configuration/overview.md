---
sidebar_position: 1
id: "vi/titan/configuration/overview"
slug: "/vi/docs/titan/configuration/overview"
title: "Cấu hình"
description: "Cấu hình phân lớp, có kiểm tra hợp lệ và nạp lại nóng cho các ứng dụng Titan."
locale: "vi"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c6d85656dab426b0"
---

# Cấu hình {#configuration}

`ConfigModule` là một trong những dịch vụ lõi được tự động nạp cùng mọi ứng dụng
Titan (bên cạnh `LoggerModule` và singleton `Netron` của `NETRON_TOKEN`).
Hãy tắt bằng `disableCoreModules: true` nếu bạn cần tự cung cấp cấu hình riêng.

Đây là điểm khởi đầu. Chi tiết trong:

- [Nguồn cấu hình](./sources.md) — tệp, env, argv, đối tượng, từ xa.
- [Kiểm tra hợp lệ](./validation.md) — kiểm tra cấu hình theo schema khi khởi động.
- [Nạp lại nóng](./hot-reload.md) — `ConfigWatcherService` và callback `onChange`.

## Mô hình tư duy {#the-mental-model}

Cấu hình được tổ chức **theo lớp**: nhiều nguồn được hợp nhất thành một
đối tượng có kiểu dữ liệu duy nhất. Các nguồn sau ghi đè lên các nguồn trước. Có thể tùy chọn
kiểm tra hợp lệ dựa trên một schema Zod.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` cũng chấp nhận `defaults` (cách viết tắt cho giá trị mặc định nội tuyến),
`cache: { enabled, ttl }`, `global` và `environment`. Để thiết lập bất đồng bộ, hãy dùng
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, và
cho các nhánh tính năng có kiểu dữ liệu, hãy dùng `ConfigModule.forFeature(name, schema)`.

> **Ba lưu ý về `ConfigModule` trong `v0.4.46`:**
> - `defaults` sẽ **bị bỏ qua bất cứ khi nào `sources` cũng được truyền vào** — nếu bạn truyền
>   `sources`, hãy đặt `{ type: 'object', data: defaults }` ở vị trí đầu tiên trong `sources`
>   thay thế.
> - `ConfigModule.forRootAsync({ imports })` **không** gắn `imports` vào
>   `DynamicModule` được trả về — hãy import các module cần thiết cho `inject` trực tiếp vào
>   module gốc hoặc module tính năng của bạn.
> - `ConfigModule.forFeature(name, schema)` đăng ký provider factory bất đồng bộ đã được
>   kiểm tra hợp lệ của nó dưới token `createToken(\`Config:${name}\`)` (từ
>   `@omnitron-dev/titan/nexus`), vì vậy hãy inject token đó để nhận phần cấu hình đã định kiểu.

## Đọc cấu hình {#reading-config}

### Thông qua `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` trả về giá trị tại đường dẫn phân tách bằng dấu chấm với
tham số generic `<T>` do nơi gọi cung cấp (nó **không** tự động lấy kiểu từ
schema Zod ở cấp module). Hãy dùng `getTyped<T>(schema, path?)` (hoặc
`ConfigModule.forFeature(name, schema)`) khi bạn muốn áp dụng kiểm tra hợp lệ bằng Zod,
kiểu trả về được suy luận, và các giá trị `.default()` / `.prefault()` của Zod.

### Thông qua các decorator {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` từ `@omnitron-dev/titan/module/config` là một decorator tham số
viết tắt cho `@Inject(CONFIG_SERVICE_TOKEN)` — nó inject
**thể hiện `ConfigService`**, chứ không phải một đối tượng cấu hình thô. (Lưu ý:
`@omnitron-dev/titan/decorators` export một decorator `@InjectConfig(path)` riêng biệt
được hỗ trợ bởi kho lưu trữ cấu hình nội bộ của Nexus.)

:::warning{title="Các decorator cấu hình chỉ lưu metadata trong `v0.4.46`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` và `@ConfigProvider` (một decorator phương thức) từ
`@omnitron-dev/titan/module/config` chỉ là các stub lưu metadata trong `v0.4.46` và
**không** được kết nối vào `ConfigModule`, `ConfigService` hay Nexus DI (`@Config`
đọc `this.__configService`, vốn không được thiết lập ở đâu cả, nên nó luôn trả về
`undefined`). Luôn inject `ConfigService` thông qua `@Inject(CONFIG_SERVICE_TOKEN)`
(hoặc `@InjectConfig()`) và đăng ký theo dõi thay đổi bằng `config.onChange(...)`.
:::

## Tại sao nên kiểm tra hợp lệ khi khởi động {#why-validate-at-boot}

Một schema có kiểu dữ liệu cho cấu hình của bạn đồng nghĩa với:

- **Cấu hình sai sẽ dừng ngay khi khởi động**, thay vì đến lần gọi đầu tiên
  cần đến giá trị lỗi đó.
- **Đọc nhánh con có kiểu dữ liệu** — `config.getTyped(CacheConfigSchema, 'cache')`
  và `ConfigModule.forFeature('cache', CacheConfigSchema)` trả về
  kiểu Zod được suy luận kèm theo các giá trị mặc định đã áp dụng.
- **Tài liệu nằm ngay trong schema** — người đọc biết được ứng dụng chấp nhận
  cấu hình nào chỉ bằng cách đọc schema Zod.

## Khi nào dùng cách nào {#when-to-use-what}

| Cách tiếp cận | Khi nào dùng |
| ------------- | ------------ |
| `ConfigService.get(path, default?)` | Đọc từng khóa riêng lẻ hoặc đường dẫn khóa động |
| `ConfigService.getTyped(schema, path?)` | Đọc nhánh con có kiểu dữ liệu, đã kiểm tra hợp lệ với giá trị mặc định từ Zod |
| `ConfigModule.forFeature(name, schema)` | Cung cấp một phần cấu hình tính năng đã kiểm tra hợp lệ cho một module |
| Hằng số tại thời điểm biên dịch | Các giá trị biên dịch không thay đổi theo từng môi trường |

Đối với các giá trị thay đổi theo từng môi trường, **luôn luôn** sử dụng cấu hình —
việc gán cứng `localhost:5432` trong mã nguồn sẽ trói buộc bạn vào một bản triển khai duy nhất.

## Đọc thêm {#read-on}

- [Nguồn cấu hình](./sources.md) — mọi loại nguồn và những gì chúng chấp nhận.
- [Kiểm tra hợp lệ](./validation.md) — các mẫu schema và cách xử lý
  lỗi.
- [Nạp lại nóng](./hot-reload.md) — `ConfigWatcherService` và
  callback `ConfigService.onChange()`.
