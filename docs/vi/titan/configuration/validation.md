---
sidebar_position: 3
id: "vi/titan/configuration/validation"
slug: "/vi/docs/titan/configuration/validation"
title: "Xác thực cấu hình"
description: "Cấu hình được kiểm tra theo schema — lỗi ngay khi khởi động, đừng để sập lúc 3 giờ sáng."
locale: "vi"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Xác thực cấu hình {#configuration-validation}

Một schema có kiểu dữ liệu cho cấu hình là cách nâng cao độ tin cậy ít tốn kém nhất mà bạn có thể áp dụng. Cấu hình sai sẽ trở thành lỗi ngay khi khởi động thay vì gây sập hệ thống lúc đang chạy vài giờ sau đó.

## Định nghĩa schema {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) trên object lồng nhau sẽ làm mất các giá trị mặc định bên trong"}

Trong zod 4, `.default(v)` là giá trị mặc định ở **đầu ra** (output default): khi khóa bị thiếu, `v` được trả về nguyên trạng mà không qua bước parse. Vì vậy `z.object({ tier: …default('memory') }).default({})` sẽ cho ra `{}` — các giá trị mặc định bên trong không bao giờ chạy, và `config.cache.tier` sẽ là `undefined` dù khi đọc schema trông như không thể xảy ra điều đó. TypeScript sẽ từ chối trường hợp này (giá trị mặc định phải thỏa mãn kiểu đầu ra), và bạn không nên dùng ép kiểu để bỏ qua lỗi đó.

`.prefault({})` là giá trị mặc định ở **đầu vào** (input default): giá trị này được parse, nên các giá trị mặc định bên trong được áp dụng và bạn thu được `{ tier: 'memory', ttlMs: 60000 }`. Viết đầy đủ cả object — `.default({ tier: 'memory', ttlMs: 60_000 })` — cũng hoạt động, nhưng phải khai báo lại mọi giá trị mặc định hai lần.
:::

Kết nối schema vào hệ thống. **`validateOnStartup` là bắt buộc** — tùy chọn này không có giá trị mặc định, nên chỉ riêng một schema sẽ không được gì parse cả và cấu hình không hợp lệ vẫn được nạp trong im lặng:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Điều gì xảy ra khi khởi động {#what-happens-at-boot}

1. Các nguồn cấu hình được nạp và gộp thành một object cấu hình ứng viên.
2. Khi cả `validateOnStartup: true` và `schema` được thiết lập, `ConfigService.onInit()` sẽ xác thực cấu hình đã gộp dựa trên schema (lưu ý: `ConfigValidatorService` chạy `schema.parse(config)` để kiểm tra tính hợp lệ rồi loại bỏ bản sao đã parse — nó **không** đóng băng `this.config` và **không** ghi ngược các giá trị `.default()` / `.prefault({})` của Zod vào kho lưu trữ thô của `ConfigService`).
3. Khi thành công: cấu hình đã nạp được cung cấp qua `ConfigService` (dùng `config.getTyped(AppConfigSchema)` hoặc `ConfigModule.forFeature(name, schema)` để lấy object đã được Zod parse kèm các giá trị mặc định của schema).
4. Khi thất bại: `ConfigService.onInit()` ném ra `Errors.badRequest('Configuration validation failed', { errors })`, lỗi này hiển thị dưới dạng `TitanError` với mã `BAD_REQUEST`. Không có class `ConfigValidationError`.

Mỗi trường không hợp lệ đều được đưa vào `details.errors`, mỗi issue của Zod tương ứng với một mục:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` là đường dẫn issue của Zod được nối bằng `.`, nên một trường lồng nhau sẽ có dạng `database.url`. Hãy tận dụng điều này để báo lỗi sớm (fail fast) trong CI: một cấu hình không vượt qua bước xác thực ở máy cục bộ thì cũng sẽ không hợp lệ trên production.

Cơ chế này chỉ chạy khi cả `validateOnStartup` và `schema` đều được thiết lập như trên.

## Giá trị mặc định {#defaults}

Các giá trị mặc định ở cấp schema (`z.number().default(60_000)`) được áp dụng khi đọc qua `config.getTyped(schema, path?)` hoặc `ConfigModule.forFeature(name, schema)` (riêng bước xác thực lúc khởi động không ghi ngược các giá trị mặc định của Zod vào các lần tra cứu thô `config.get(...)` — hãy truyền tham số dự phòng cho `config.get(path, fallback)` hoặc dùng `ConfigModule.forRoot({ defaults })` cho việc tra cứu thô). Đây là nơi phù hợp cho "các giá trị mặc định hợp lý cho môi trường phát triển":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Đừng đặt các giá trị mặc định của môi trường production ở đây — chúng nên đến từ `production.yaml` để mọi thứ thật rõ ràng.

## Ép kiểu {#coercion}

`@omnitron-dev/titan/validation` export lại Zod tiêu chuẩn (`export { z } from 'zod'`) mà không có lớp bọc ép kiểu tùy chỉnh nào. Thay vào đó, `ConfigLoaderService.parseEnvValue()` sẽ parse trước các chuỗi biến môi trường thành kiểu boolean (`true` / `false`), số nguyên/số thực, `null`, và mảng/object JSON — nhờ vậy một trường `z.number()` hoặc `z.boolean()` sẽ nhận được giá trị nguyên thủy đã parse từ nguồn `env`. Giá trị ngày giờ **không** được `parseEnvValue()` tự động parse (chúng vẫn là chuỗi trừ khi schema của bạn dùng `z.coerce.date()`).

## Xác thực theo từng phần {#per-section-validation}

Bạn có thể chỉ xác thực một lát cắt của cấu hình mà không cần nạp toàn bộ schema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` sẽ parse giá trị tại `path` (hoặc toàn bộ cấu hình khi bỏ qua `path`) và ném lỗi nếu không khớp.

Rất hữu ích trong các dynamic module có tùy chọn là một nhánh con của cấu hình toàn cục.

## Dùng branded type để tăng độ an toàn {#branded-types-for-safety}

Đối với các giá trị không bao giờ được phép vô tình chuyển đổi qua lại (ví dụ: URL so với chuỗi thông thường), hãy dùng `.brand` của Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` và `string` giờ đây là hai kiểu khác biệt; bạn không thể truyền một chuỗi thông thường vào nơi yêu cầu `DatabaseUrl`. Điều này giúp phát hiện các lỗi kiểu "tôi quên đọc đúng khóa cấu hình" ngay ở cấp độ kiểu dữ liệu.

## Các anti-pattern cần tránh {#anti-patterns}

- **`z.unknown()` ở khắp mọi nơi.** Điều này làm mất hết ý nghĩa của việc xác thực. Hãy dùng các kiểu cụ thể; nếu một giá trị có thể mang một trong nhiều cấu trúc khác nhau, hãy dùng union.
- **Xác thực trong code thay vì trong schema.** Kiểm tra lúc chạy trong `onInit` phù hợp cho các bất biến suy ra từ trạng thái (chẳng hạn schema cơ sở dữ liệu khớp với code), nhưng không dành cho cấu trúc của cấu hình — đó mới là việc của schema.
- **Tùy chọn (optional) hay mặc định (default) cho giá trị production.** Hãy dùng giá trị mặc định để tiện cho quá trình phát triển. Các giá trị của production nên là bắt buộc để nếu thiếu một giá trị nào đó, quá trình khởi động sẽ báo lỗi ngay.
