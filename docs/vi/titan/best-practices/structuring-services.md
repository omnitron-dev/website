---
sidebar_position: 1
id: "vi/titan/best-practices/structuring-services"
slug: "/vi/docs/titan/best-practices/structuring-services"
title: "Cấu trúc Service"
description: "Cách xác định kích thước, tổ chức và kết hợp các service khi codebase phát triển."
locale: "vi"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Cấu trúc Service {#structuring-services}

Service là đơn vị hành vi. Module là đơn vị cấu thành. Xác định đúng kích thước thì codebase sẽ mở rộng dễ dàng; sai thì sẽ không thể mở rộng được.

## Xác định kích thước service theo bounded context {#size-a-service-by-its-bounded-context}

Một service nên tương ứng với một *bounded context* — một vùng có tính gắn kết chặt chẽ về mặt ý nghĩa nghiệp vụ. Không phải một bảng cơ sở dữ liệu, không phải một HTTP endpoint, cũng không phải một màn hình. Mà là một bounded context.

| Phân chia kích thước chưa tốt                | Tốt hơn                                    |
| ------------------------------------------- | ------------------------------------------ |
| `UsersTableService` (một bảng)              | `UsersService` (khái niệm người dùng)      |
| `LoginEndpointService` (một route)          | `AuthService` (xác thực nói chung)         |
| `OrderListPageService` (một màn hình)       | `OrdersService` (đơn hàng nói chung)       |

Một service quá nhỏ sẽ nhấn chìm codebase trong mã boilerplate để điều phối. Một service quá lớn sẽ trở nên khó khăn khi kiểm thử và tái cấu trúc.

Quy tắc ngón tay cái: 5–15 phương thức `@Public` là mức hợp lý. Quá 20 phương thức, hãy bắt đầu tách nhỏ.

## Gọi giữa các ứng dụng {#calls-across-applications}

Trong cùng một tiến trình, hãy inject service đó. Giữa các ứng dụng Titan, hãy expose một Netron service có đánh phiên bản và gọi interface định kiểu của nó thông qua Netron client. Chỉ cần gắn chính sách phân quyền cho phương thức của service một lần duy nhất. Service sẽ đánh giá cùng một chính sách đó cho các caller từ trình duyệt, CLI và service khác. Cấp quyền truy cập dựa trên danh tính đã xác thực của từng caller.

Sử dụng Netron transport phù hợp với kết nối. Ví dụ: trình duyệt có thể dùng HTTP cho request và WebSocket cho subscription. Netron đảm nhận handshake, gọi phương thức và đóng khung sự kiện trên các kết nối đó. Khi tích hợp một provider có wire protocol riêng, hãy giữ client đó trong provider adapter và expose thao tác của ứng dụng thông qua Netron. [Các transport của Netron](../netron/transports.md)

## Nhóm các service vào module theo domain, không theo layer {#group-services-into-modules-by-domain-not-by-layer}

**Sai** — theo layer:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

"Module controllers" không có điểm chung thực sự nào — nó gom các tính năng không liên quan lại với nhau chỉ vì chúng có chung tên layer.

**Đúng** — theo domain:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Lúc này `UsersModule` đã tự khép kín. Việc tái cấu trúc nó sẽ không làm ảnh hưởng đến phần code không liên quan.

## Giữ các phương thức `@Public` gọn nhẹ {#keep-public-methods-small}

Một phương thức `@Public` là một wire contract. Nó nên:

- Nhận đầu vào có kiểu rõ ràng (được kiểm tra hợp lệ ở ranh giới).
- Ủy quyền xử lý công việc cho các helper private.
- Trả về đầu ra có kiểu rõ ràng.

Phần lớn logic nên nằm trong các phương thức private hoặc trong các helper được inject (repository, validator, calculator). Phương thức `@Public` chỉ đóng vai trò là lớp vỏ.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

Khi đọc phương thức `@Public`, người đọc sẽ nắm được wire contract và luồng xử lý tổng quan. Các helper sẽ đảm nhận phần chi tiết.

## Hạn chế gọi trực tiếp giữa các service trong cùng tiến trình khi có thể {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Hai service trong cùng một tiến trình có thể gọi nhau trực tiếp thông qua DI. Điều này hoạt động bình thường — nhưng có thể che giấu sự phụ thuộc chéo (coupling). Hai mẫu thiết kế nên ưu tiên:

- **Repository dùng chung.** Nếu cả `UsersService` và `OrdersService` đều cần tra cứu người dùng, cả hai hãy cùng inject `UsersRepository`. Chúng không cần đến chính `UsersService`.
- **Domain event.** Nếu `OrdersService` cần phản ứng khi người dùng thay đổi, hãy đăng ký lắng nghe `user.updated` thay vì gọi trực tiếp `UsersService`.

Những cách này giúp giảm sự phụ thuộc trực tiếp giữa service với service và giúp việc tách thành các tiến trình riêng biệt (về sau) trở nên dễ dàng hơn.

## Tận dụng tối đa các provider nội bộ trong module {#use-module-private-providers-liberally}

Một provider nằm trong `providers` nhưng không nằm trong `exports` sẽ ẩn đối với các module khác. Hãy dùng cách này cho:

- Các repository nội bộ (`UsersRepository`).
- Các validator (`UsersValidator`).
- Các mapper (`UsersDtoMapper`).
- Các helper mà public API sử dụng nhưng không bên nào khác cần tới.

Bề mặt export càng nhỏ thì mức độ phụ thuộc chéo càng thấp.

## Tránh mẫu thiết kế "service kế thừa service" {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Có hai vấn đề:

- **Phụ thuộc ngầm.** Một thay đổi trong `BaseService` sẽ ảnh hưởng đến mọi lớp con.
- **Nhập nhằng về DI.** Thứ gì sẽ được inject vào `BaseService`? Cùng một thứ hay các thứ khác nhau tùy theo từng lớp con?

Hãy ưu tiên composition: tách phần logic dùng chung thành một helper service rồi inject nó vào.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Các anti-pattern {#anti-patterns}

- **God service.** Một `AppService` chứa tới 30 phương thức trải dài qua mọi domain. Luôn có thể tách nhỏ được.
- **Service nghèo nàn (anemic service).** Một service chỉ có một phương thức ủy quyền sang một lời gọi repository. Hãy inline nó; service đó không mang lại giá trị gì.
- **Truy cập cơ sở dữ liệu trực tiếp trong các phương thức `@Public`.** Điều này gắn chặt wire contract với schema. Hãy sử dụng repository (kể cả khi nó chỉ là một lớp mỏng).
- **Lưu trạng thái trong singleton service.** Trạng thái của instance sẽ bị chia sẻ qua mọi lời gọi. Hãy chuyển sang service có phạm vi `Request` hoặc lưu vào cơ sở dữ liệu.
