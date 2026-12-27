---
sidebar_position: 1
id: "vi/titan/configuration/overview"
slug: "/vi/docs/titan/configuration/overview"
title: "Cấu hình"
description: "Hệ thống cấu hình phân lớp, có xác thực và hỗ trợ nạp lại nóng cho các ứng dụng Titan."
locale: "vi"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Cấu hình {#configuration}

`ConfigModule` là một trong hai module cốt lõi được tự động nạp cùng mọi ứng dụng Titan (module còn lại là `LoggerModule`). Tắt bằng `disableCoreModules: true` nếu bạn cần tự cung cấp module riêng.

Đây là điểm khởi đầu. Chi tiết trong:

- [Nguồn cấu hình](./sources.md) — tệp, env, argv, đối tượng, từ xa.
- [Xác thực](./validation.md) — cấu hình được kiểm tra theo schema khi khởi động.
- [Nạp lại nóng](./hot-reload.md) — `ConfigWatcherService` và hàm callback `onChange`.

## Mô hình tư duy {#the-mental-model}

Cấu hình được tổ chức **theo lớp**: nhiều nguồn gộp lại thành một đối tượng có kiểu duy nhất. Các nguồn sau ghi đè các nguồn trước. Có thể tùy chọn xác thực theo một schema Zod.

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
    // …
  }
}
```

`get<T>(path, default?)` trả về giá trị có kiểu tại đường dẫn phân tách bởi dấu chấm. Giá trị mặc định được trả về nếu khóa bị thiếu.

### Thông qua các decorator {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` tiêm (inject) một giá trị cụ thể. `@InjectConfig()` tiêm toàn bộ đối tượng cấu hình.

Các decorator cấu hình bổ sung:

| Decorator | Tác dụng |
| --- | --- |
| `@ConfigSchema(schema)` | Schema Zod cấp lớp cho nhánh con cấu hình của lớp này |
| `@Configuration(prefix?)` | Gắn một lớp vào một tiền tố cấu hình (tự động điền các trường) |
| `@ConfigWatch(path)` | Phương thức chạy khi đường dẫn được theo dõi thay đổi |
| `@ConfigDefaults({...})` | Cung cấp các giá trị mặc định ở cấp lớp |
| `@ConfigProvider(name)` | Đánh dấu một lớp là nhà cung cấp cấu hình tùy chỉnh |

## Tại sao nên xác thực khi khởi động {#why-validate-at-boot}

Một schema có kiểu cho cấu hình của bạn đồng nghĩa với:

- **Cấu hình sai sẽ dừng ngay khi khởi động**, chứ không phải ở lần gọi đầu tiên cần đến giá trị lỗi.
- **An toàn kiểu trong mã nguồn** — `config.get('database.url')` trả về kiểu của schema, không phải `string | undefined`.
- **Tài liệu nằm ngay trong schema** — người đọc biết ứng dụng chấp nhận cấu hình nào bằng cách đọc schema Zod.

## Khi nào dùng cách nào {#when-to-use-what}

| Cách tiếp cận | Khi nào sử dụng |
| --- | --- |
| `ConfigService.get(path)` | Đọc nhiều khóa không liên quan; đường dẫn khóa động |
| `@Config(path, default?)` | Một lớp cần một hoặc hai giá trị cụ thể |
| `@Configuration(prefix)` | Một lớp đóng vai trò là *góc nhìn có kiểu* của một nhánh con cấu hình |
| Hằng số lúc biên dịch | Các giá trị lúc biên dịch không thay đổi theo môi trường |

Đối với các giá trị thay đổi theo môi trường, **luôn luôn** dùng cấu hình — việc gán cứng `localhost:5432` trong mã nguồn sẽ trói buộc bạn vào một môi trường triển khai duy nhất.

## Đọc tiếp {#read-on}

- [Nguồn cấu hình](./sources.md) — mọi loại nguồn và những gì nó chấp nhận.
- [Xác thực](./validation.md) — các mẫu schema và xử lý lỗi.
- [Nạp lại nóng](./hot-reload.md) — `ConfigWatcherService` và hàm callback `ConfigService.onChange()`.
