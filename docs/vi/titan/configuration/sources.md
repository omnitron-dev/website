---
sidebar_position: 2
id: "vi/titan/configuration/sources"
slug: "/vi/docs/titan/configuration/sources"
title: "Nguồn cấu hình"
description: "Tệp, biến môi trường, argv, đối tượng, nguồn từ xa — mọi cách để nạp cấu hình vào ứng dụng."
locale: "vi"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Nguồn cấu hình {#configuration-sources}

Một nguồn (source) tạo ra một đối tượng cấu hình từng phần. Nhiều nguồn sẽ được gộp (merge) lại với nhau; phần hợp nhất đó chính là cấu hình mà ứng dụng của bạn nhìn thấy.

Các kiểu dữ liệu bên dưới là union `ConfigSource` thực tế từ `@omnitron-dev/titan/module/config`:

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

Đọc tệp khi khởi động. Định dạng được tự động nhận diện từ phần mở rộng nếu `format` không được chỉ định.

> Kiểu `format` chấp nhận `'toml' | 'ini'`, nhưng `ConfigLoaderService`
> hiện tại chỉ phân tích cú pháp (parse) `json`, `yaml`, `env`, và
> `properties` — truyền `toml`/`ini` sẽ ném lỗi tại thời điểm nạp. Hãy sử dụng
> một trong các định dạng được hỗ trợ cho đến khi trình nạp hỗ trợ thêm.

#### Phạm vi bỏ qua của `optional` {#what-optional-forgives}

`optional: true` có nghĩa là tệp có thể VẮNG MẶT. Nó không có nghĩa là tệp có thể SAI LỆCH.

Một đường dẫn không tồn tại sẽ trả về `{}` và quá trình khởi động vẫn tiếp tục, đây chính là mục đích của tùy chọn này — chẳng hạn một tệp `config/local.yaml` nằm trong git-ignore mà hầu hết các máy không có. Nhưng một tệp ĐÃ TỒN TẠI mà không thể sử dụng — nội dung không thể phân tích cú pháp, `format` không được hỗ trợ, đường dẫn không thể đọc — sẽ ném lỗi, bất kể có đặt `optional` hay không.

Ranh giới được đặt tại nơi trình nạp vốn đã phân tách: bước kiểm tra tồn tại. Trước đây, một lỗi đánh máy trong tệp YAML tùy chọn thường bị bỏ qua dễ dàng như thể tệp không tồn tại, khiến ứng dụng khởi động với giá trị mặc định mà không có dấu hiệu nào cho thấy tệp được yêu cầu đọc đã bị phớt lờ. Đó là lỗi mà `optional` ít có thể chấp nhận nhất, bởi người vận hành đã viết tệp đó tin rằng cấu hình bên trong đang có hiệu lực.

Hai trường hợp này được phân biệt trong mã nguồn — trình nạp đánh dấu lỗi là `malformed` — thay vì so khớp nội dung chuỗi thông báo, nên hành vi này không thay đổi ngay cả khi câu chữ thông báo thay đổi.

### Biến môi trường {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Các biến môi trường khớp với `prefix` sẽ trở thành khóa cấu hình. `APP_DATABASE__URL` trở thành `database.url` khi `separator: '__'`.

### Tham số dòng lệnh (Argv) {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Đọc các cờ dòng lệnh (command-line flags).

### Đối tượng nội tuyến {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Lưu ý dùng `data` (không phải `value`). Đây là một literal object; hữu ích cho các giá trị mặc định không đáng để tạo riêng một tệp.

### HTTP từ xa {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Tải cấu hình từ một URL. Cơ chế tải lại định kỳ phụ thuộc vào phần triển khai cụ thể; hãy kiểm tra mã nguồn của `ConfigLoaderService` để biết hành vi hiện tại.

## Thứ tự nguồn {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Các nguồn được gộp theo thứ tự liệt kê (deep merge — nguồn đứng sau ghi đè nguồn đứng trước theo từng khóa lá):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Bạn cũng có thể gán `priority` tường minh trên `IConfigSource` cơ sở khi thứ tự tự nhiên không thuận tiện.

## Bố cục nguồn theo quy ước {#conventional-source-layout}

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

- `default.yaml` — được commit vào git, chứa các giá trị mặc định hợp lý.
- `local.yaml` — được git-ignore, chứa phần ghi đè của lập trình viên.
- Biến môi trường `APP_*` — chứa secret cho production, các tham số hạ tầng động.

Các tệp theo từng môi trường (`production.yaml`, v.v.) có thể được nạp bằng cách thêm một nguồn bổ sung có `path` được tính toán khi khởi động từ cơ chế phát hiện môi trường của ứng dụng.

## Nguồn tùy chỉnh {#custom-sources}

Tự cung cấp trình nạp của riêng bạn bằng cách kế thừa `ConfigLoaderService` hoặc triển khai `IConfigSource` cùng một shim đăng ký. Interface của nguồn và trình nạp nằm trong `@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Các anti-pattern cần tránh {#anti-patterns}

- **Lưu secret trong các tệp được commit lên git.** `config/default.yaml` không nên chứa secret của môi trường production. Hãy dùng biến môi trường hoặc trình quản lý secret.
- **Đường dẫn cấu hình động lấy từ đầu vào người dùng.** Đây là lỗ hổng config-injection. Chỉ sử dụng các đường dẫn tĩnh hoặc giá trị từ các nguồn đáng tin cậy.
- **Cấu hình nguyên khối khổng lồ.** Một tệp `default.yaml` dài 500 dòng rất khó đọc hiểu và bảo trì. Hãy tách thành các tệp theo từng domain và nạp riêng lẻ.
