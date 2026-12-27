---
sidebar_position: 3
id: "vi/titan/modules-system/module-discovery"
slug: "/vi/docs/titan/modules-system/module-discovery"
title: "Khám phá module"
description: "Cách tìm kiếm, nạp và sắp xếp thứ tự các module."
locale: "vi"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Khám phá module {#module-discovery}

Quá trình khám phá module được thực hiện **tường minh**. Titan không quét hệ thống tệp
để tìm module khi khởi động. Mọi module được ứng dụng nạp đều phải có thể truy vết được
từ đồ thị `imports` của module gốc.

## Quá trình duyệt khám phá {#the-discovery-walk}

Khi `Application.create(RootModule)` chạy:

1. Module gốc được thêm vào registry.
2. Từng mục `import` của module gốc được duyệt qua.
3. Với mỗi module được import, các `import` của nó tiếp tục được duyệt.
4. Quá trình khám phá tiếp tục theo chiều rộng (breadth-first) cho đến khi không còn module mới nào xuất hiện.
5. Mỗi module duy nhất chỉ được đăng ký đúng một lần.

Kết quả là một danh sách module được sắp xếp theo thứ tự tô-pô. Các provider được
đăng ký vào container theo thứ tự này để các phần phụ thuộc luôn đứng trước
những thành phần phụ thuộc vào chúng.

## Tại sao cơ chế này lại tường minh {#why-this-is-explicit}

Giải pháp thay thế — tự động quét hệ thống tệp — có ba vấn đề
nghiêm trọng:

- **Gây bất ngờ.** Thêm một tệp vào sai thư mục sẽ âm thầm nạp
  mã nguồn. Đổi tên một tệp làm thay đổi runtime theo cách mà `git diff`
  không thể hiện ra.
- **Kiểm thử dễ sai lệch.** Các bài kiểm thử chỉ nạp một tập hợp module cục bộ sẽ khác biệt
  với môi trường production khi khởi động.
- **Khởi động chậm.** Việc duyệt hệ thống tệp mở rộng kém; các lệnh import tường minh
  có độ phức tạp O(số-module-thực-sự-được-nạp), không phải O(kích-thước-repo).

Đồ thị tường minh chỉ tốn thêm vài dòng `imports: [...]` để
đổi lại một runtime vận hành chính xác như những gì mã nguồn của bạn thể hiện.

## Tập hợp đã đăng ký {#the-registered-set}

Sau khi khám phá, registry lưu giữ:

| Thuộc tính                                   | Kiểu         |
| -------------------------------------------- | ------------ |
| Tham chiếu lớp module                        | `Function`   |
| Tên module (mặc định là tên lớp)             | `string`     |
| Phiên bản module (tùy chọn)                  | `string`     |
| Cờ tĩnh hoặc động                            | `boolean`    |
| Các import đã phân giải (sau khi loại trùng) | `IModule[]`  |
| Các provider đã phân giải                    | `Provider[]` |
| Các export đã phân giải                      | `Token[]`    |

Kiểm tra thông qua sự kiện `module:registered` hoặc qua mã nguồn bằng
`app.modules`.

## Phát hiện chu trình {#detecting-cycles}

Quá trình duyệt khám phá sẽ phát hiện các chu trình giữa các module. Một chu trình sẽ ném ra lỗi khi
khởi động cùng toàn bộ đường dẫn chu trình:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Các chu trình import module xuất hiện dưới dạng `TitanError`. Các chu trình phụ thuộc
ở cấp độ provider bên trong DI container là một lỗi `CircularDependencyError`
riêng biệt từ Nexus.)

Cách khắc phục mang tính cấu trúc — tách phần dùng chung sang một module thứ ba,
hoặc đảo ngược một trong các phần phụ thuộc (thường thông qua callback hoặc interface).
Xem [Phụ thuộc vòng tròn](../di/circular-dependencies.md).

## Nạp trễ {#lazy-loading}

Một số ứng dụng muốn nạp các module theo nhu cầu (các tính năng quản trị được
đóng gói trên production nhưng không nên chạy trong mọi lần khởi động, các tích hợp tùy chọn
được bật theo feature flag).

Titan không tích hợp sẵn cơ chế nạp trễ module tại runtime. Các mẫu thiết kế
được ưu tiên là:

- **Import có điều kiện.** Xây dựng mảng `imports` của module gốc
  theo điều kiện khi khởi động:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Provider có điều kiện.** Bên trong một module, chỉ đăng ký các provider
  nếu một cờ cấu hình được thiết lập, sử dụng kiểu `ConditionalProvider`
  từ Nexus:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  Các trường điều kiện gồm `condition` (một hàm kiểm tra trên
  `ResolutionContext`) và `fallback` (một provider được dùng khi
  điều kiện là false). Hàm trợ giúp `createConditionalProvider` từ
  `@omnitron-dev/titan/nexus` tạo ra cấu trúc tương tự.

Những điều này được quyết định tại thời điểm gọi `Application.create`. Việc nạp/gỡ
thực sự linh hoạt tại runtime là bài toán đa ứng dụng; hãy sử dụng bộ điều phối
Omnitron cho việc đó.

Xem [tiêm phụ thuộc](../di/overview.md) để biết cách đăng ký và phân giải provider.
