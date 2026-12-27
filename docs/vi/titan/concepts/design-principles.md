---
sidebar_position: 1
id: "vi/titan/concepts/design-principles"
slug: "/vi/docs/titan/concepts/design-principles"
title: "Nguyên tắc thiết kế"
description: "Bảy quyết định kỹ thuật định hình mọi API trong Titan."
locale: "vi"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Nguyên tắc thiết kế {#design-principles}

Mỗi framework đều có một vài quyết định mang tính trụ cột. Titan có bảy quyết định như vậy. Chúng
không thể thương lượng bên trong framework — đó là cách framework được
thiết kế, lý do các API có hình dạng như hiện tại, và những gì thay đổi khi bạn
xây dựng ứng dụng trên nền tảng của nó.

## 1. Tường minh thay vì cơ chế ngầm {#1-explicitness-over-magic}

Đăng ký các provider và import của ứng dụng một cách tường minh:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Một số API cũng sử dụng cơ chế khám phá (discovery) và quy ước: các decorator của scheduler/event quét
các provider đã đăng ký, cơ chế module discovery có thể nạp các đường dẫn đã cấu hình, và một số
method decorator đọc các trường instance theo quy ước hoặc giá trị fallback trong ngữ cảnh xung quanh (ambient fallback).
Hãy kiểm tra hợp đồng kết nối (wiring contract) của từng decorator thay vì mặc định rằng constructor
injection là nguồn duy nhất cung cấp dependency.

## 2. Chỉ trả chi phí cho những gì bạn sử dụng {#2-pay-only-for-what-you-use}

Các module của Titan là những workspace package tách biệt, nhưng phần lõi Titan đã phụ thuộc vào
Pino, Zod, hỗ trợ WebSocket và các thư viện runtime khác. Config và Logger được
nạp mặc định trừ khi các module lõi bị vô hiệu hóa. Một tích hợp không sử dụng có thể
tránh việc khởi tạo mà không cần gỡ bỏ package của nó khỏi đồ thị cài đặt.

Hãy tham khảo [danh mục phụ thuộc module](../modules/module-map.mdx#install-footprint)
và các package manifest để nắm rõ chi phí cài đặt. Bản thân việc tách riêng package
không đồng nghĩa với runtime footprint nhỏ hơn hay khả năng tương thích phiên bản độc lập.

## 3. Cùng một tập thành phần nguyên thủy vận hành hệ thống {#3-the-same-primitives-operate-the-system}

Omnitron được xây dựng trên vòng đời, DI của Titan và Netron RPC. CLI và Console sử dụng
các daemon service đã được công bố. Các Titan service độc lập vẫn cần phần kết nối,
xác thực và đo đạc (instrumentation) riêng; chúng không tự động có được HTTP metrics
server của daemon hay các cầu nối orchestrator chỉ bằng cách import một module.

Health RPC và các HTTP probe là những điểm truy cập (entry point) khác nhau. Hãy truy vết đúng route
hoặc service method thực tế được operator sử dụng trước khi quy hành vi của nó cho một module.

## 4. Contract là một kiểu TypeScript {#4-the-contract-is-a-typescript-type}

Wire contract giữa server và mọi caller — trình duyệt, di động,
service-to-service, CLI — chính là **bản thân TypeScript service interface**.
Không có bước sinh mã (codegen). Không có đặc tả OpenAPI phải giữ đồng bộ.
Không có biên dịch protobuf.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Một thay đổi ở chữ ký hàm phía server sẽ làm lỗi bản build ở mọi caller ngay trong
cùng một lần chạy `tsc`. Sự sai lệch (drift) trở thành lỗi biên dịch, chứ không phải cuộc gọi cảnh báo production lúc 3 giờ sáng.

## 5. Lỗi là giá trị {#5-errors-are-values}

Các service method có thể thất bại sẽ ném ra các lỗi định kiểu (`TitanError` và
các lớp con của nó), mỗi lỗi mang theo status theo kiểu HTTP, một payload `details`
có cấu trúc, và một `code` ổn định. Client sẽ nhận được chính xác
lỗi định kiểu đó với cùng một payload.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Các instance `Error` gốc phát sinh từ mã nguồn của bạn sẽ được bọc bằng
`ErrorCode.INTERNAL_ERROR` (status 500) và được ghi log trên server
cùng với stack trace gốc. Client sẽ không bao giờ thấy một lỗi 500 mơ hồ không có
cấu trúc.

## 6. Vòng đời có thể quan sát được {#6-lifecycle-is-observable}

Mỗi service có thể khai báo `onInit`, `onStart`, `onStop`, `onDestroy`.
Container kích hoạt chúng theo **thứ tự phụ thuộc** — các service có nhiều
dependency hơn sẽ khởi tạo sau các dependency của chúng, và tắt trước chúng. Một
lỗi ở bất kỳ pha nào sẽ hủy bỏ quá trình chuyển trạng thái tương ứng bằng một lỗi
định kiểu. Không có trạng thái "khởi tạo nửa vời" nơi một số service đã
sẵn sàng còn một số khác thì chưa.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

Quá trình tắt (shutdown) chạy các lifecycle hook theo thứ tự ngược lại với một watchdog
`gracefulShutdownTimeout` toàn cục. Cơ chế hard exit đảm bảo không có tiến trình zombie nào bị sót lại.

## 7. Container là nguồn chân lý duy nhất {#7-the-container-is-the-single-source-of-truth}

Mọi đối tượng do Titan quản lý đều thuộc sở hữu của Nexus container.
Container phân giải các dependency, quản lý các scope, áp dụng middleware,
và kích hoạt các lifecycle hook. Điều này dẫn đến ba hệ quả:

- **Không có biến toàn cục (globals).** Một "global service" thực chất là một provider có phạm vi singleton
  bên trong container.
- **Không rò rỉ instance.** Các bài test khởi tạo một container mới cho mỗi
  test; không có gì bị lưu truyền giữa các test với nhau.
- **Một nơi duy nhất để tra cứu.** Khi bạn hỏi "ứng dụng này chứa những gì?",
  câu trả lời là "mọi thứ container đang nắm giữ, theo cấu trúc liên kết (topology)
  được khai báo bởi các module."

## Hình hài mà những quyết định này tạo ra {#the-shape-these-decisions-produce}

Một ứng dụng Titan, khi nhìn từ bên ngoài, là:

- Một đối tượng `Application` duy nhất sở hữu mọi thứ.
- Một cây các module với phần imports / exports / providers được khai báo rõ ràng.
- Một tập các service được phơi bày qua Netron.
- Một tập các module hệ sinh thái tùy chọn (config, logger, db, cache, v.v.).
- Không có trạng thái ngầm định (ambient state).

Một ứng dụng Titan, khi nhìn từ bên trong một service method, là:

- `this` là service instance, được inject các dependency qua constructor.
- Các tham số của method được kiểm tra hợp lệ (validate) dựa trên schema bạn đã khai báo.
- Trace context được gắn vào async scope hiện tại.
- Logger truy cập qua `this.logger` được gắn sẵn tên của service.
- Các lỗi được ném ra sẽ trở thành phản hồi định kiểu trên đường truyền.

Đó là toàn bộ framework. Hãy đọc tiếp để tìm hiểu cơ chế hoạt động chi tiết.
