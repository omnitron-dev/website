---
sidebar_position: 3
id: "vi/titan/modules-system/module-discovery"
slug: "/vi/docs/titan/modules-system/module-discovery"
title: "Khám phá module"
description: "Cách các module được tìm thấy, nạp và sắp xếp thứ tự."
locale: "vi"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Khám phá module {#module-discovery}

Trong `Application.create(...)`, quá trình khám phá module diễn ra **tường minh theo mặc định**. Mọi module mà ứng dụng nạp đều có thể truy cập được từ đồ thị `imports` của module gốc, trừ khi bạn chủ động bật tính năng khám phá qua hệ thống tệp thông qua `autoDiscovery: true` / `scanPaths` hoặc `app.discoverModules()` (lưu ý rằng API đơn giản `titan()` bật `autoDiscovery: true` theo mặc định).

## Quá trình duyệt tìm module {#the-discovery-walk}

Khi `Application.create(RootModule)` chạy:

1. Module gốc được thêm vào registry.
2. Từng `import` của module gốc được duyệt qua.
3. Với mỗi module được import, các `import` của chính nó tiếp tục được duyệt.
4. Quá trình khám phá tiếp tục theo chiều rộng (breadth-first) cho đến khi không còn module mới nào xuất hiện.
5. Mỗi module duy nhất chỉ được đăng ký đúng một lần.

Kết quả là một danh sách module đã được sắp xếp topo (topologically sorted). Các provider được đăng ký vào container theo đúng thứ tự này để các dependency luôn đứng trước những thành phần phụ thuộc vào chúng.

## Vì sao cơ chế này mang tính tường minh {#why-this-is-explicit}

Phương án thay thế — tự động quét hệ thống tệp — tồn tại ba vấn đề nghiêm trọng:

- **Thiếu nhất quán ngoài ý muốn.** Việc thêm một tệp vào nhầm thư mục sẽ âm thầm nạp mã nguồn đó. Đổi tên một tệp có thể làm thay đổi hành vi runtime theo cách mà `git diff` không thể hiện rõ.
- **Bài kiểm thử dễ gãy.** Các bài kiểm thử chỉ nạp một phần tập hợp module sẽ chạy lệch với môi trường production ngay lúc khởi động.
- **Khởi động chậm.** Việc duyệt hệ thống tệp mở rộng kém; các import tường minh có độ phức tạp O(số lượng module thực tế được nạp), thay vì O(kích thước repo).

Đồ thị tường minh chỉ tốn thêm vài dòng `imports: [...]` để đổi lấy một runtime vận hành chính xác như những gì mã nguồn của bạn khai báo.

## Tập hợp module đã đăng ký {#the-registered-set}

Sau khi khám phá, registry lưu giữ:

| Thuộc tính                                      | Kiểu dữ liệu |
| ----------------------------------------------- | ------------ |
| Tham chiếu đến lớp module                       | `Function`   |
| Tên module (mặc định theo tên lớp)              | `string`     |
| Phiên bản module (tùy chọn)                     | `string`     |
| Cờ tĩnh hay động                                | `boolean`    |
| Các import đã phân giải (sau khi khử trùng lặp) | `IModule[]`  |
| Các provider đã phân giải                       | `Provider[]` |
| Các export đã phân giải                         | `Token[]`    |

Bạn có thể kiểm tra thông qua sự kiện `module:registered` hoặc truy cập bằng mã nguồn qua `app.modules`.

## Phát hiện chu trình phụ thuộc {#detecting-cycles}

Quá trình duyệt tìm sẽ phát hiện các chu trình giữa các module. Khi có chu trình, ứng dụng sẽ ném lỗi ngay lúc khởi động kèm theo đầy đủ đường dẫn chu trình:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Chu trình import giữa các module xuất hiện dưới dạng `TitanError`. Các chu trình phụ thuộc ở mức provider bên trong DI container là một ngoại lệ riêng biệt mang tên `CircularDependencyError` từ Nexus.)

Cách khắc phục mang tính cấu trúc — tách phần dùng chung ra một module thứ ba, hoặc đảo ngược một trong các phụ thuộc (thường thông qua callback hoặc interface). Xem [Phụ thuộc vòng](../di/circular-dependencies.md).

## Nạp lười (Lazy loading) {#lazy-loading}

Một số ứng dụng muốn nạp module theo nhu cầu (chẳng hạn các tính năng quản trị được đóng gói lên production nhưng không nên chạy trong mọi lần khởi động, hoặc các tích hợp tùy chọn được bật bằng feature flag).

Để đăng ký module động sau khi khởi động, `Application` cung cấp `app.registerDynamic(module)`. Đối với việc lựa chọn ngay lúc khởi động, các mẫu thiết kế được ưu tiên là:

- **Import có điều kiện.** Xây dựng mảng `imports` của module gốc dựa trên điều kiện lúc khởi động:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Provider có điều kiện.** Bên trong một module, chỉ đăng ký provider khi một cờ cấu hình được thiết lập, sử dụng kiểu `ConditionalProvider` từ Nexus:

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

  Các trường điều kiện bao gồm `condition` (một hàm vị từ kiểm tra trên `ResolutionContext`) và `fallback` (một provider được dùng khi điều kiện trả về false). Hàm trợ giúp `createConditionalProvider` từ `@omnitron-dev/titan/nexus` cũng tạo ra cấu trúc tương tự.

Các lựa chọn này được quyết định tại thời điểm gọi `Application.create`. Việc nạp/gỡ bỏ thực sự linh hoạt ở thời điểm runtime là bài toán ở cấp đa ứng dụng; hãy sử dụng bộ điều phối Omnitron cho nhu cầu đó.

Xem [dependency injection](../di/overview.md) để tìm hiểu về việc đăng ký và phân giải provider.
