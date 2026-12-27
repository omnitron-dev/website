---
sidebar_position: 6
id: "vi/titan/identifiers"
slug: "/vi/docs/titan/identifiers"
title: "Định danh"
description: "Nên chọn trình tạo ID nào, và vì sao mặc định lại sắp xếp theo thời gian."
locale: "vi"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Định danh {#identifiers}

`@omnitron-dev/titan/utils` cung cấp tám trình tạo ID. Chúng khác nhau ở những gì chúng đảm bảo, và sự khác biệt đó quan trọng nhất khi ID trở thành khóa trong cơ sở dữ liệu.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — mặc định cho các hàng được lưu trữ {#generateuuidv7--the-default-for-stored-rows}

Một UUIDv7 theo chuẩn RFC 9562: dấu thời gian 48-bit tính theo mili-giây, tiếp theo là bộ đếm 12-bit, rồi đến 74 bit ngẫu nhiên. Từ cấu trúc này có hai tính chất đi kèm, và cả hai đều rất đáng giá.

**Nó sắp xếp theo thời gian tạo dưới dạng chuỗi.** `01a07bd1-66a7-7c7a-…` — phần hex đứng đầu là dấu thời gian, nên thứ tự từ điển chính là thứ tự thời gian. Một B-tree đánh khóa bằng giá trị này sẽ chèn nối tiếp vào một phía thay vì ghi vào các trang ngẫu nhiên, đó là sự khác biệt giữa một trang lá nóng (hot leaf page) và một chỉ mục bị phân tán. Khóa chính UUIDv4 từ bỏ tính cục bộ đó mà không mang lại lợi ích gì.

**Nó đơn điệu trong cùng một tiến trình.** Trong cùng một mili-giây, bộ đếm sẽ tăng dần (4096 giá trị mỗi ms). Khi bộ đếm tràn, dấu thời gian sẽ tăng thêm một đơn vị thay vì lặp lại — nhờ đó thứ tự vẫn được giữ vững ngay cả trong một đợt gọi dồn dập nhanh hơn xung đồng hồ.

Đã đo kiểm thực tế, không phải suy đoán: 20.000 lần gọi liên tiếp cho ra kết quả đã được sắp xếp sẵn, không trùng lặp.

Tính ngẫu nhiên lấy từ `node:crypto`, rút từ một pool 640-byte được nạp lại sau mỗi ~64 ID, nên một đợt gọi dồn dập chỉ tốn một lời gọi hệ thống (syscall) thay vì sáu mươi tư lần.

`generateUuid()` là bí danh (alias) của hàm này. Hãy ưu tiên dùng tên tường minh — chỉ riêng `Uuid` thường khiến hầu hết mọi người đọc hiểu là "v4", trong khi phiên bản mới là điểm cốt lõi.

## Các hàm còn lại {#the-rest}

| Hàm                          | Định dạng                      | Mục đích                                              |
| ---------------------------- | ------------------------------ | ----------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (từ một v7)    | một lần phân giải DI — cũng sắp xếp theo thời gian    |
| `generateConnectionId()`     | `conn_` + 16 hex               | một kết nối truyền tải (transport connection)         |
| `generateTraceId()`          | 32 hex                         | trace-id của W3C Trace Context                        |
| `generateSpanId()`           | 16 hex                         | span-id của W3C Trace Context                         |
| `generateLockValue()`        | 32 hex                         | giá trị rào chắn (fencing value) của khóa phân tán    |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex           | bất kỳ thứ gì khác cần một thẻ dễ đọc                 |

Độ dài của trace và span không phải là lựa chọn theo phong cách: W3C Trace Context cố định chúng ở mức 16 và 8 byte, nên giá trị có độ dài khác đều bị mọi bên tiêu thụ header từ chối.

`generateLockValue()` được cố tình thiết kế ngẫu nhiên thay vì sắp xếp theo thời gian. Giá trị khóa được so sánh bằng nhau khi giải phóng khóa — mục đích là để không ai có thể đoán hoặc tái tạo được nó, và việc có thứ tự sẽ vô tình tạo cơ hội để thử đoán.

## Cách lựa chọn {#choosing}

Hãy dùng `generateUuidV7()` cho bất kỳ dữ liệu nào được lưu vào bảng cơ sở dữ liệu. Dùng ID hex có tiền tố cho những thứ nằm trong bộ nhớ hoặc trong dòng log, nơi người đọc nhận được lợi ích khi thấy rõ loại đối tượng là gì. Chỉ dùng các hàm hỗ trợ trace và span cho đúng giao thức của chúng.

Đối với các ID an toàn cho URL và ngắn hơn UUID — như liên kết chia sẻ, tên định danh công khai — hãy xem [`@omnitron-dev/cuid`](../utilities/cuid.md): 16 ký tự base36 so với 36 ký tự của UUID, không có dấu gạch ngang cần thoát ký tự hay bị cắt đứt khi nhấp đúp chuột.

Thứ bạn đánh đổi là khả năng sắp xếp, và rất đáng để nắm chính xác lý do. Một cuid CÓ nhúng dấu thời gian base36 — nhưng nằm sau một chữ cái đầu ngẫu nhiên, nên các ID liên tiếp không sắp xếp theo thứ tự thời gian. Đã đo kiểm: 5.000 ID liên tiếp cho ra không theo thứ tự, trong khi 20.000 UUIDv7 cho ra kết quả đã được sắp xếp sẵn.

Bạn cũng đánh đổi *định dạng*: một cột kiểu `uuid` trong Postgres, và mọi công cụ nhận diện cấu trúc đó.

Vì vậy: dùng cuid khi ID được con người đọc hoặc gõ, dùng `generateUuidV7()` khi nó là một khóa.
