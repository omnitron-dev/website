---
sidebar_position: 2
id: "vi/titan/configuration/sources"
slug: "/vi/docs/titan/configuration/sources"
title: "Nguồn cấu hình"
description: "Tệp, biến môi trường, argv, đối tượng, từ xa — mọi cách để nạp cấu hình vào."
locale: "vi"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Nguồn cấu hình {#configuration-sources}

Một nguồn tạo ra một đối tượng cấu hình từng phần. Nhiều nguồn sẽ được gộp lại;
phần hợp nhất đó chính là những gì ứng dụng của bạn nhìn thấy.

Các kiểu dữ liệu dưới đây là union `ConfigSource` thực tế từ
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Năm loại nguồn tích hợp sẵn {#five-built-in-source-types}

### Tệp — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Đọc tệp khi khởi động. Định dạng được tự động nhận diện từ phần mở rộng nếu
`format` không được chỉ định.

> Kiểu `format` chấp nhận `'toml' | 'ini'`, nhưng `ConfigLoaderService` hiện tại
> chỉ phân tích cú pháp `json`, `yaml`, `env`, và `properties` — việc truyền
> `toml`/`ini` sẽ ném ra lỗi tại thời điểm nạp. Hãy sử dụng một trong các
> định dạng được hỗ trợ cho đến khi trình nạp hỗ trợ thêm.

#### Những gì `optional` bỏ qua {#what-optional-forgives}

`optional: true` có nghĩa là tệp có thể VẮNG MẶT. Nó không có nghĩa là tệp có thể
SAI.

Một đường dẫn bị thiếu sẽ trả về `{}` và quá trình khởi động vẫn tiếp tục, đó chính
là mục đích của tùy chọn này — chẳng hạn một tệp `config/local.yaml` bị bỏ qua bởi
git mà hầu hết các máy không có. Nhưng một tệp TỒN TẠI mà không thể sử dụng được —
nội dung không thể phân tích cú pháp, `format` không được hỗ trợ, đường dẫn không
thể đọc — sẽ ném lỗi, bất kể có `optional` hay không.

Ranh giới được đặt ngay tại nơi trình nạp đã thực hiện: bước kiểm tra tồn tại.
Trước đây, một lỗi gõ nhầm trong tệp YAML tùy chọn thường bị bỏ qua dễ dàng như
một tệp bị thiếu, khiến ứng dụng khởi động bằng giá trị mặc định mà không có bất
kỳ dấu hiệu nào cho thấy tệp được chỉ định đọc đã bị phớt lờ. Đó là lỗi mà
`optional` ít có khả năng chấp nhận nhất, vì người vận hành đã viết tệp tin rằng
cấu hình đó đang có hiệu lực.

Hai trường hợp được phân biệt trong mã nguồn — trình nạp đánh dấu lỗi là
`malformed` — thay vì khớp theo nội dung thông báo, nên hành vi này không thay đổi
ngay cả khi câu chữ thay đổi.

### Biến môi trường {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Các biến môi trường khớp với `prefix` trở thành khóa cấu hình. `APP_DATABASE__URL`
trở thành `database.url` khi `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Đọc các cờ dòng lệnh.

### Đối tượng nội tuyến {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Lưu ý dùng `data` (không phải `value`). Một đối tượng literal; hữu ích cho các
giá trị mặc định không cần thiết phải tạo tệp riêng.

### Remote HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Lấy cấu hình một lần cho mỗi lần gọi `load()` / `reload()` (nó **không** thăm dò
định kỳ). `ConfigLoaderService.loadRemote()` mặc định dùng `timeout: 5_000` ms và
`retry: 3` lần thử lại với cơ chế exponential backoff từ 200 ms–2 s + jitter đối
với các lỗi `5xx`, `408`, `429`, `AbortError`, và các lỗi mạng tạm thời.

## Thứ tự nguồn {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Các nguồn được gộp theo thứ tự liệt kê (gộp sâu — nguồn sau ghi đè theo từng
khóa lá):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Bạn cũng có thể gán `priority` tường minh trên `IConfigSource` cơ sở khi thứ tự
tự nhiên không thuận tiện.

## Bố cục nguồn thông dụng {#conventional-source-layout}

Một mẫu phổ biến:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — được đưa vào git, chứa các giá trị mặc định hợp lý.
- `local.yaml` — bị git bỏ qua, chứa các phần ghi đè của nhà phát triển.
- Các biến môi trường `APP_*` — bí mật cho production, các tham số hạ tầng động.

Các tệp theo từng môi trường (`production.yaml`, v.v.) có thể được nạp bằng cách
thêm một nguồn bổ sung có `path` được tính toán lúc khởi động từ cơ chế phát hiện
môi trường của ứng dụng.

## Nguồn tùy chỉnh {#custom-sources}

Cung cấp trình nạp của riêng bạn bằng cách kế thừa `ConfigLoaderService` hoặc triển
khai `IConfigSource` kèm một shim đăng ký. Cả hai đều được xuất từ
`@omnitron-dev/titan/module/config`.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Lưu bí mật trong các tệp commit lên git.** `config/default.yaml` không nên
  chứa bí mật của môi trường production. Hãy dùng biến môi trường hoặc trình quản
  lý bí mật.
- **Đường dẫn cấu hình động từ dữ liệu đầu vào của người dùng.** Một lỗ hổng
  chèn cấu hình (config-injection). Chỉ sử dụng các đường dẫn tĩnh hoặc giá trị từ
  các nguồn đáng tin cậy.
- **Cấu hình nguyên khối khổng lồ.** Một tệp `default.yaml` dài 500 dòng rất khó
  theo dõi và suy luận. Hãy chia nhỏ thành các tệp theo từng miền (domain) và nạp
  riêng lẻ.
