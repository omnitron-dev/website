---
sidebar_position: 1
id: "vi/titan/concepts/design-principles"
slug: "/vi/docs/titan/concepts/design-principles"
title: "Nguyên lý thiết kế"
description: "Bảy quyết định kỹ thuật định hình mọi API trong Titan."
locale: "vi"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Nguyên lý thiết kế {#design-principles}

Mỗi framework đều có một vài quyết định mang tính trụ cột. Titan có bảy quyết định như vậy. Chúng không phải là những điều có thể thỏa hiệp bên trong framework — chúng chính là cách framework được thiết kế, lý do các API có hình hài như hiện tại, và những gì thay đổi khi bạn xây dựng trên nền tảng này.

## 1. Tường minh thay vì cơ chế ẩn {#1-explicitness-over-magic}

Đăng ký các provider và import của ứng dụng một cách tường minh:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Một số API cũng sử dụng cơ chế khám phá (discovery) và quy ước: các decorator của scheduler/event quét qua các provider đã đăng ký, cơ chế khám phá module có thể nạp các đường dẫn đã cấu hình, và một số method decorator nhất định đọc các trường instance theo quy ước hoặc fallback theo ngữ cảnh bao quanh. Hãy kiểm tra hợp đồng đấu nối (wiring contract) của từng decorator thay vì mặc định rằng constructor injection là nguồn cung cấp dependency duy nhất.

## 2. Chỉ trả chi phí cho những gì bạn sử dụng {#2-pay-only-for-what-you-use}

Các module của Titan là những workspace package tách biệt, nhưng phần lõi Titan vốn đã phụ thuộc vào Pino, Zod, hỗ trợ WebSocket và các thư viện runtime khác. Config và Logger được nạp mặc định trừ khi các core module bị tắt. Một tích hợp không dùng đến có thể tránh được việc khởi tạo mà không cần gỡ bỏ package của nó khỏi đồ thị cài đặt.

Hãy dùng [bảng thống kê phụ thuộc module](../modules/module-map.mdx#install-footprint) và các package manifest để nắm rõ chi phí cài đặt. Riêng việc tách package không đồng nghĩa với dung lượng runtime nhỏ hơn hay khả năng tương thích phiên bản độc lập.

## 3. Cùng các thành phần nền tảng vận hành hệ thống {#3-the-same-primitives-operate-the-system}

Omnitron được xây dựng trên vòng đời, DI của Titan và Netron RPC. CLI và Console sử dụng các daemon service đã được công bố. Các Titan service chạy độc lập vẫn cần tự thiết lập phần đấu nối, xác thực và đo lường (instrumentation) của riêng mình; chúng không tự động có được HTTP metrics server hay các cầu nối orchestrator của daemon chỉ bằng việc import một module.

Health RPC và các HTTP probe là những điểm vào (entry point) khác nhau. Hãy lần theo đúng route hoặc phương thức service mà trình vận hành thực tế sử dụng trước khi quy kết hành vi của nó cho một module.

## 4. Hợp đồng là một kiểu TypeScript {#4-the-contract-is-a-typescript-type}

Hợp đồng truyền tải (wire contract) giữa server và bất kỳ bên gọi nào — trình duyệt, di động, service-to-service, CLI — chính là **bản thân TypeScript service interface**. Không có bước codegen. Không có đặc tả OpenAPI nào phải giữ đồng bộ. Không có bước biên dịch protobuf.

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

Một thay đổi về chữ ký (signature) trên server sẽ làm hỏng quá trình build ở mọi bên gọi trong cùng một lần chạy `tsc`. Sự sai lệch hợp đồng là một lỗi biên dịch, chứ không phải một cuộc gọi báo sự cố production lúc 3 giờ sáng.

## 5. Lỗi là giá trị {#5-errors-are-values}

Các phương thức service có thể gặp lỗi sẽ ném ra các lỗi có kiểu (`TitanError` và các lớp con của nó), mỗi lỗi mang theo một status theo kiểu HTTP, một payload `details` có cấu trúc, và một `code` ổn định. Client sẽ nhận được chính xác lỗi có kiểu đó với cùng payload.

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

Qua tầng truyền tải **HTTP**, các instance `Error` nguyên bản nổi lên từ mã nguồn của bạn sẽ được chuyển đổi qua `toTitanError` thành `ErrorCode.INTERNAL_ERROR` (status `500`) và được ghi log trên server. Qua **các tầng truyền tải nhị phân của Netron** (WebSocket, TCP, Unix), các lớp con `Error` tiêu chuẩn được tuần tự hóa qua msgpack ext `126` với danh tính lớp và thông điệp được giữ nguyên (stack trace mặc định bị lược bỏ). Hãy ném ra các instance `TitanError` tường minh với thông điệp có chủ đích cho các lỗi hướng tới client thay vì để các thông điệp `Error` thô đi qua đường truyền.

## 6. Vòng đời có thể quan sát được {#6-lifecycle-is-observable}

Các provider khai báo `onInit` và `onDestroy` (hoặc `@PostConstruct` / `@PreDestroy`), trong khi các lớp `@Module` khai báo `onStart(app)` và `onStop(app)`. Titan chạy quá trình khởi động và dừng module theo thứ tự phụ thuộc / ngược thứ tự phụ thuộc và hủy các instance DI provider trước khi tháo dỡ module. Một lỗi trong quá trình khởi động sẽ hủy bỏ quá trình chuyển trạng thái và rollback các module đã khởi động để không bao giờ có trạng thái chạy "khởi tạo dang dở".

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

Quá trình tắt (shutdown) chạy các lifecycle hook theo thứ tự ngược lại với một watchdog `gracefulShutdownTimeout` toàn cục. Cơ chế thoát cứng đảm bảo không còn tiến trình zombie nào sót lại.

## 7. Container là nguồn chân lý duy nhất {#7-the-container-is-the-single-source-of-truth}

Mọi đối tượng do Titan quản lý đều thuộc sở hữu của Nexus container. Container phân giải các dependency, quản lý các scope, áp dụng middleware, kích hoạt các lifecycle hook. Ba hệ quả đi kèm:

- **Không có biến toàn cục (globals).** Một "global service" thực chất là một provider có scope singleton trong container.
- **Không rò rỉ instance.** Các bài kiểm thử khởi tạo một container mới cho mỗi test; không có gì bị lưu giữ giữa chúng.
- **Một nơi duy nhất để tra cứu.** Khi bạn hỏi "ứng dụng này chứa những gì?", câu trả lời là "mọi thứ mà container đang nắm giữ, theo cấu trúc liên kết (topology) được các module khai báo."

## Hình hài mà các quyết định này tạo ra {#the-shape-these-decisions-produce}

Một ứng dụng Titan, nhìn từ bên ngoài, gồm có:

- Một đối tượng `Application` duy nhất sở hữu mọi thứ.
- Một cây các module với các phần imports / exports / providers được khai báo.
- Một tập các service được phơi bày qua Netron.
- Một tập các module hệ sinh thái tùy chọn (config, logger, db, cache, v.v.).
- Không có trạng thái bao quanh ngầm định (zero ambient state).

Một ứng dụng Titan, nhìn từ bên trong một phương thức service, gồm có:

- `this` là instance của service, được constructor-inject cùng các dependency của nó.
- Các tham số đầu vào được kiểm chứng tự động khi một `@Contract` cấp lớp được khai báo phía trên `@Service` (hoặc kiểm chứng đầy đủ đầu vào/đầu ra thông qua `ValidationMiddleware`).
- Khi được đấu nối trong ingress middleware (`extractTraceparent` + `withTrace`), một ngữ cảnh truy vết W3C (trace context) luôn được gắn chặt vào async scope hiện tại qua `@omnitron-dev/titan/tracing`.
- Ghi log có cấu trúc được inject qua `LOGGER_TOKEN` (`ILogger`) hoặc `@Logger()`.
- Các lỗi được ném ra trở thành các phản hồi có cấu trúc trên đường truyền (`TitanError` trên mọi tầng truyền tải; HTTP bọc các `Error` thông thường thành `500 INTERNAL_ERROR`).

Đó là toàn bộ framework. Hãy đọc tiếp để tìm hiểu cơ chế hoạt động chi tiết.
