---
sidebar_position: 3
id: "vi/titan/configuration/validation"
slug: "/vi/docs/titan/configuration/validation"
title: "Xác thực cấu hình"
description: "Cấu hình được kiểm tra bằng schema — lỗi ngay khi khởi động, không phải lúc 3 giờ sáng."
locale: "vi"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Xác thực cấu hình {#configuration-validation}

Một schema định kiểu cho cấu hình là giải pháp cải thiện độ ổn định ít tốn kém nhất mà bạn có thể áp dụng. Lỗi sai cấu hình sẽ gây lỗi ngay khi khởi động thay vì làm ứng dụng sập trong lúc chạy nhiều giờ sau đó.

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

:::warning{title=".default({}) trên một object lồng nhau sẽ làm mất các giá trị mặc định bên trong"}

Trong zod 4, `.default(v)` là giá trị mặc định ở **đầu ra**: khi key bị thiếu, `v` được trả về nguyên trạng mà không qua bước parse. Do đó `z.object({ tier: …default('memory') }).default({})` sẽ cho ra `{}` — các giá trị mặc định bên trong không bao giờ chạy, và `config.cache.tier` sẽ là `undefined` trong khi schema lại trông như không thể xảy ra trường hợp đó. TypeScript sẽ từ chối cách viết này (giá trị mặc định phải thỏa mãn kiểu đầu ra), và bạn không nên dùng ép kiểu để bỏ qua lỗi đó.

`.prefault({})` là giá trị mặc định ở **đầu vào**: giá trị này được đưa qua bước parse, nên các giá trị mặc định bên trong vẫn được áp dụng và bạn nhận được `{ tier: 'memory', ttlMs: 60000 }`. Viết đầy đủ toàn bộ object — `.default({ tier: 'memory', ttlMs: 60_000 })` — cũng hoạt động, nhưng phải khai báo lặp lại mọi giá trị mặc định hai lần.
:::

Kết nối schema vào module. **`validateOnStartup` là bắt buộc** — tùy chọn này không có giá trị mặc định, nên nếu chỉ khai báo schema thì sẽ không có gì parse nó và cấu hình không hợp lệ vẫn được nạp trong im lặng:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Điều gì xảy ra khi khởi động {#what-happens-at-boot}

1. Các nguồn cấu hình được nạp và gộp thành một object cấu hình ứng viên.
2. Khi cả `validateOnStartup: true` và `schema` đều được thiết lập, `ConfigService.onInit()` sẽ xác thực cấu hình đã gộp dựa trên schema (lưu ý: `ConfigValidatorService` chạy `schema.parse(config)` để kiểm tra tính hợp lệ rồi hủy bỏ bản sao đã parse — nó **không** đóng băng `this.config` và **không** ghi ngược các giá trị `.default()` / `.prefault({})` của Zod vào kho lưu trữ thô của `ConfigService`).
3. Khi thành công: cấu hình đã nạp được cung cấp thông qua `ConfigService` (hãy dùng `config.getTyped(AppConfigSchema)` hoặc `ConfigModule.forFeature(name, schema)` để lấy object đã được Zod parse kèm theo các giá trị mặc định từ schema).
4. Khi thất bại: `ConfigService.onInit()` ném ra `Errors.badRequest('Configuration validation failed', { errors })`, lỗi này xuất hiện dưới dạng một `TitanError` với mã `BAD_REQUEST`. Không có lớp `ConfigValidationError`.

Mỗi trường không hợp lệ được đưa vào `details.errors`, mỗi vấn đề của Zod tương ứng một mục:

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

`path` là đường dẫn lỗi của Zod được nối bằng dấu `.`, vì vậy một trường lồng nhau sẽ có dạng `database.url`. Hãy tận dụng điều này để fail fast trong CI: một cấu hình không vượt qua xác thực ở môi trường local thì cũng sẽ không hợp lệ ở môi trường production.

Quá trình này chỉ chạy khi cả `validateOnStartup` và `schema` đều được thiết lập như ở trên.

## Giá trị mặc định {#defaults}

Các giá trị mặc định ở mức schema (`z.number().default(60_000)`) được áp dụng khi đọc thông qua `config.getTyped(schema, path?)` hoặc `ConfigModule.forFeature(name, schema)` (chỉ bật xác thực khi khởi động sẽ không ghi ngược các giá trị mặc định của Zod vào các lượt tra cứu `config.get(...)` thô — hãy truyền đối số dự phòng cho `config.get(path, fallback)`, dùng `ConfigModule.forRoot({ defaults })` khi bỏ qua `sources`, hoặc đặt `{ type: 'object', data: { ... } }` làm mục đầu tiên khi chỉ định `sources` tường minh). Đây là nơi phù hợp cho "giá trị mặc định hợp lý khi phát triển":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Đừng đặt các giá trị mặc định cho production ở đây — chúng nên đến từ `production.yaml` để mọi thứ được tường minh.

## Ép kiểu {#coercion}

`@omnitron-dev/titan/validation` xuất lại Zod tiêu chuẩn (`export { z } from 'zod'`) mà không có lớp bọc ép kiểu tùy chỉnh. Thay vào đó, `ConfigLoaderService.parseEnvValue()` tiền phân tích các chuỗi biến môi trường thành kiểu boolean (`true` / `false`), số nguyên/số thực, `null`, và mảng/object JSON — nhờ vậy một trường `z.number()` hoặc `z.boolean()` sẽ nhận được kiểu dữ liệu nguyên thủy đã phân tích từ nguồn `env`. Kiểu ngày tháng **không** được `parseEnvValue()` tự động phân tích (chúng vẫn giữ nguyên dạng chuỗi trừ khi schema của bạn dùng `z.coerce.date()`).

## Xác thực theo từng phần {#per-section-validation}

Bạn có thể xác thực chỉ một phần của cấu hình mà không cần nạp toàn bộ schema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` sẽ parse giá trị tại `path` (hoặc toàn bộ cấu hình khi bỏ qua `path`) và ném lỗi nếu không khớp.

Điều này rất hữu ích trong các module động có tùy chọn là một nhánh con của cấu hình toàn cục.

## Branded types để đảm bảo an toàn kiểu {#branded-types-for-safety}

Đối với những giá trị không bao giờ được phép chuyển đổi nhầm lẫn cho nhau (ví dụ: URL so với chuỗi thông thường), hãy sử dụng `.brand` của Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

Lúc này `DatabaseUrl` và `string` là hai kiểu tách biệt; bạn không thể truyền một chuỗi thông thường vào nơi yêu cầu `DatabaseUrl`. Cách này giúp phát hiện các lỗi "quên đọc đúng config key" ngay ở mức kiểm tra kiểu.

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng `z.unknown()` ở mọi nơi.** Làm mất đi ý nghĩa của việc xác thực. Hãy dùng các kiểu cụ thể; nếu một giá trị có thể có một trong nhiều hình dạng, hãy dùng union.
- **Xác thực trong code thay vì trong schema.** Kiểm tra lúc chạy trong `onInit` phù hợp với các bất biến phụ thuộc vào trạng thái (như schema cơ sở dữ liệu khớp với code), nhưng không phù hợp để kiểm tra cấu trúc cấu hình — đó là việc của schema.
- **Dùng optional hay default cho các giá trị production.** Hãy dùng giá trị mặc định để tiện lợi khi phát triển. Các giá trị production nên là bắt buộc để việc thiếu cấu hình sẽ làm quá trình khởi động thất bại ngay.
