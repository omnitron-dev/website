---
sidebar_position: 1
id: "vi/utilities/index"
slug: "/vi/docs/utilities"
title: "Tổng quan"
description: "Chọn một tiện ích cho promise, ID, sự kiện, dữ liệu nhị phân hoặc cơ sở tri thức có thể tìm kiếm."
locale: "vi"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Tiện ích {#utilities}

Các gói này có thể được cài đặt riêng lẻ và dùng chung phiên bản phát hành với Omnitron. Hãy chọn gói phù hợp với ứng dụng của bạn.

| Tác vụ | Gói | Tính năng cung cấp |
| --- | --- | --- |
| Điều phối tác vụ bất đồng bộ | [Common](./common.md) | Các hàm hỗ trợ Promise, giới hạn đồng thời, kiểm tra kiểu (type predicate) và cấu trúc dữ liệu |
| Tạo mã định danh an toàn cho URL | [Cuid](./cuid.md) | Chuỗi ID chống xung đột |
| Phân phối sự kiện trong một tiến trình | [EventEmitter](./eventemitter.md) | Các listener với chế độ song song, tuần tự và rút gọn (reduction) |
| Mã hóa giá trị để lưu trữ hoặc truyền tải | [MessagePack](./msgpack.md) | Tuần tự hóa nhị phân với các phần mở rộng đã đăng ký cho kiểu bổ sung |
| Lập chỉ mục mã nguồn để tìm kiếm | [KB](./kb.md) | Trích xuất mã nguồn, lập chỉ mục và truy vấn |

## Nơi các tiện ích được sử dụng {#where-theyre-used}

Titan Events sử dụng EventEmitter cho event bus của mình. Bộ tuần tự hóa gói tin của Netron sử dụng MessagePack cho RPC nhị phân. Omnitron CLI cung cấp tính năng tìm kiếm và lập chỉ mục KB cho các agent thông qua `omnitron kb mcp`.

## Sử dụng độc lập {#standalone-use}

Để thực hiện tuần tự hóa hai chiều (round-trip) một giá trị trong dự án Node.js, hãy cài đặt codec và import hai thao tác của nó.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

Trình quản lý gói sẽ tự động cài đặt các phụ thuộc runtime của codec, bao gồm cả Common. [Danh mục gói](../reference/packages.md) liệt kê các gói nền tảng khác cùng vai trò của chúng.
