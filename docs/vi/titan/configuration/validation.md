---
sidebar_position: 3
id: "vi/titan/configuration/validation"
slug: "/vi/docs/titan/configuration/validation"
title: "Xác thực cấu hình"
description: "Cấu hình được kiểm tra bằng schema — dừng ngay khi khởi động, không phải lỗi lúc 3 giờ sáng."
locale: "vi"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Xác thực cấu hình {#configuration-validation}

Một schema có kiểu dữ liệu cho cấu hình là giải pháp cải thiện độ tin cậy tiết kiệm nhất mà bạn có thể áp dụng. Cấu hình sai sẽ trở thành lỗi ngay khi khởi động thay vì gây sập hệ thống lúc chạy sau đó nhiều giờ.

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

:::warning{title=".default({}) trên nested object sẽ làm mất các giá trị mặc định bên trong"}

Trong zod 4, `.default(v)` là giá trị mặc định **đầu ra** (output default): khi key bị thiếu, `v` được trả về nguyên trạng mà không qua bước parse. Vì vậy `z.object({ tier: …default('memory') }).default({})` sẽ trả về `{}` — các giá trị mặc định bên trong không bao giờ chạy, và `config.cache.tier` là `undefined` dù schema trông như không thể xảy ra điều đó. TypeScript sẽ báo lỗi (giá trị mặc định phải khớp với kiểu đầu ra), và bạn không nên ép kiểu để bỏ qua lỗi này.

Còn `.prefault({})` là giá trị mặc định **đầu vào** (input default): giá trị này được parse, nên các giá trị mặc định bên trong được áp dụng và bạn nhận được `{ tier: 'memory', ttlMs: 60000 }`. Viết đầy đủ cả object — `.default({ tier: 'memory', ttlMs: 60_000 })` — cũng hoạt động, nhưng bạn phải khai báo lặp lại mọi giá trị mặc định hai lần.
:::

Kết nối schema vào cấu hình. **`validateOnStartup` là bắt buộc** — tùy chọn này không có giá trị mặc định, nên nếu chỉ khai báo schema thì sẽ không có bước parse nào chạy và cấu hình không hợp lệ vẫn được nạp trong im lặng:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Điều gì xảy ra khi khởi động {#what-happens-at-boot}

1. Các nguồn cấu hình được nạp và hợp nhất thành một object cấu hình ứng viên.
2. Object ứng viên được parse dựa trên schema.
3. Khi thành công: kết quả đã có kiểu được đóng băng (frozen) và cung cấp qua `ConfigService`.
4. Khi thất bại: `ConfigService.initialize()` ném ra `Errors.badRequest('Configuration validation failed', { errors })`, và lỗi này xuất hiện dưới dạng `TitanError` với mã `BAD_REQUEST`. Không có class `ConfigValidationError` riêng.

Mỗi trường không hợp lệ được đưa vào `details.errors`, tương ứng một mục cho mỗi issue của Zod:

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

`path` là đường dẫn issue của Zod được nối bằng `.`, vì vậy một trường lồng nhau sẽ có dạng `database.url`. Hãy tận dụng điều này để fail fast trong CI: một cấu hình không vượt qua bước xác thực ở local thì cũng sẽ không hợp lệ trên production.

Quá trình này chỉ chạy khi cả `validateOnStartup` và `schema` đều được thiết lập như trên.

## Giá trị mặc định {#defaults}

Các giá trị mặc định ở cấp độ schema (`z.number().default(60_000)`) sẽ được áp dụng khi không có nguồn nào cung cấp giá trị đó. Đây là nơi phù hợp cho "giá trị mặc định hợp lý cho môi trường development":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Đừng đặt các giá trị mặc định của production ở đây — chúng nên đến từ `production.yaml` để luôn rõ ràng và tường minh.

## Ép kiểu tự động (Coercion) {#coercion}

`@omnitron-dev/titan/validation` cung cấp Zod với tính năng ép kiểu (coercion) được bật sẵn cho các nguồn biến môi trường. Một trường `z.number()` có thể đọc giá trị từ chuỗi `"3000"` và tự động ép kiểu. Tương tự đối với boolean và date.

Để parse chặt chẽ hơn (nguồn cấu hình bắt buộc phải cung cấp đúng kiểu dữ liệu), hãy dùng `z.number().strict()` và các phương thức tương tự.

## Xác thực theo từng phần {#per-section-validation}

Bạn có thể xác thực chỉ một phần nhỏ của cấu hình mà không cần nạp toàn bộ schema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` parse giá trị tại `path` (hoặc toàn bộ cấu hình khi bỏ qua `path`) và ném lỗi nếu giá trị không khớp.

Hữu ích trong các module động có cấu hình tùy chọn là một nhánh con của cấu hình toàn cục.

## Branded types để tăng an toàn kiểu {#branded-types-for-safety}

Đối với những giá trị không bao giờ được phép vô tình chuyển đổi qua lại (ví dụ: URL so với chuỗi thông thường), hãy dùng `.brand` của Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` và `string` lúc này là hai kiểu tách biệt; bạn không thể truyền một chuỗi thông thường vào nơi yêu cầu `DatabaseUrl`. Nhờ đó phát hiện sớm các lỗi kiểu "tôi quên đọc đúng key cấu hình" ngay ở mức kiểu dữ liệu.

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng `z.unknown()` ở khắp nơi.** Làm mất đi ý nghĩa của việc xác thực. Hãy dùng các kiểu cụ thể; nếu một giá trị có thể có nhiều dạng khác nhau, hãy dùng union.
- **Xác thực trong code thay vì trong schema.** Kiểm tra lúc chạy trong `onInit` phù hợp cho các bất biến phụ thuộc vào trạng thái (ví dụ schema cơ sở dữ liệu khớp với code), nhưng không phù hợp cho cấu trúc cấu hình — đó là việc của schema.
- **Dùng optional thay vì giá trị mặc định cho cấu hình production.** Chỉ dùng giá trị mặc định để tiện lợi khi phát triển. Các giá trị của production nên là bắt buộc để việc thiếu cấu hình sẽ làm dừng quá trình khởi động.
