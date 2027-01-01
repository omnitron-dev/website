---
sidebar_position: 1
id: "vi/titan/configuration/overview"
slug: "/vi/docs/titan/configuration/overview"
title: "Cấu hình"
description: "Cấu hình phân lớp, có kiểm tra hợp lệ và hỗ trợ hot-reload cho các ứng dụng Titan."
locale: "vi"
canonicalId: "titan/configuration/overview"
canonicalSha256: "7df5436bad0c4410"
---

# Cấu hình {#configuration}

`ConfigModule` là một trong hai module cốt lõi được tự động nạp cùng mọi
ứng dụng Titan (module còn lại là `LoggerModule`). Hãy tắt bằng
`disableCoreModules: true` nếu bạn cần tự cung cấp cấu hình riêng.

Đây là điểm khởi đầu. Chi tiết xem tại:

- [Nguồn cấu hình](./sources.md) — tệp, env, argv, object, remote.
- [Kiểm tra hợp lệ](./validation.md) — cấu hình được kiểm tra theo schema khi khởi động.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` và callback `onChange`.

## Mô hình tư duy {#the-mental-model}

Cấu hình được tổ chức **theo lớp**: nhiều nguồn được hợp nhất thành một
object duy nhất có kiểu dữ liệu. Các nguồn sau ghi đè lên các nguồn trước. Có thể tùy chọn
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

`ConfigModule.forRoot` cũng nhận `defaults` (cách viết tắt cho các giá trị mặc định nội tuyến),
`cache: { enabled, ttl }`, `global` và `environment`. Để thiết lập bất đồng bộ, hãy dùng
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, và
đối với các nhánh cấu hình theo tính năng có kiểu dữ liệu, hãy dùng `ConfigModule.forFeature(name, schema)`.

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
tham số generic `<T>` do bên gọi cung cấp (giá trị này **không** được tự động suy luận kiểu từ
schema Zod ở cấp module). Hãy dùng `getTyped<T>(schema, path?)` (hoặc
`ConfigModule.forFeature(name, schema)`) khi bạn muốn áp dụng kiểm tra hợp lệ bằng Zod,
kiểu trả về được suy luận và các giá trị `.default()` / `.prefault()` của Zod.

### Thông qua các decorator {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` từ `@omnitron-dev/titan/module/config` là một parameter
decorator viết gọn cho `@Inject(CONFIG_SERVICE_TOKEN)` — nó inject
**thực thể `ConfigService`**, chứ không phải một config object thô. (Lưu ý:
`@omnitron-dev/titan/decorators` export một decorator `@InjectConfig(path)`
riêng biệt, hoạt động dựa trên kho cấu hình nội bộ của Nexus.)

:::warning{title="Các decorator cấu hình chỉ chứa metadata trong `v0.4.45`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` và `@ConfigProvider` (một method decorator) từ
`@omnitron-dev/titan/module/config` chỉ là các stub chứa metadata trong `v0.4.45` và
**không** được kết nối vào `ConfigModule`, `ConfigService` hay Nexus DI (`@Config`
đọc `this.__configService`, nhưng không có thành phần nào gán giá trị này, nên nó luôn trả về
`undefined`). Luôn inject `ConfigService` thông qua `@Inject(CONFIG_SERVICE_TOKEN)`
(hoặc `@InjectConfig()`) và đăng ký theo dõi thay đổi bằng `config.onChange(...)`.
:::

## Tại sao cần kiểm tra hợp lệ khi khởi động {#why-validate-at-boot}

Việc có một schema định kiểu cho cấu hình mang lại:

- **Cấu hình sai sẽ báo lỗi ngay khi khởi động**, chứ không phải ở lần gọi đầu tiên
  cần đến giá trị lỗi đó.
- **Đọc nhánh cấu hình có kiểu dữ liệu** — `config.getTyped(CacheConfigSchema, 'cache')`
  và `ConfigModule.forFeature('cache', CacheConfigSchema)` trả về
  kiểu Zod được suy luận cùng các giá trị mặc định đã được áp dụng.
- **Tài liệu nằm ngay trong schema** — người đọc biết ứng dụng chấp nhận
  những cấu hình nào chỉ bằng cách đọc schema Zod.

## Khi nào dùng cách nào {#when-to-use-what}

| Cách tiếp cận | Khi nào sử dụng |
| -------- | ---- |
| `ConfigService.get(path, default?)` | Đọc từng key riêng lẻ hoặc các đường dẫn key động |
| `ConfigService.getTyped(schema, path?)` | Đọc nhánh cấu hình có kiểm tra hợp lệ, định kiểu sẵn và áp dụng giá trị mặc định Zod |
| `ConfigModule.forFeature(name, schema)` | Cung cấp một phần cấu hình tính năng đã được kiểm tra hợp lệ cho một module |
| Hằng số tại thời điểm biên dịch | Các giá trị tại thời điểm biên dịch không thay đổi theo môi trường |

Đối với các giá trị thay đổi theo môi trường, hãy **luôn** dùng cấu hình —
việc hardcode `localhost:5432` trong mã nguồn sẽ trói buộc bạn vào một môi trường triển khai duy nhất.

## Đọc tiếp {#read-on}

- [Nguồn cấu hình](./sources.md) — mọi loại nguồn và những gì nó chấp nhận.
- [Kiểm tra hợp lệ](./validation.md) — các mẫu schema và xử lý
  lỗi.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` và
  callback `ConfigService.onChange()`.
