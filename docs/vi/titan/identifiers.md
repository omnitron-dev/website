---
sidebar_position: 6
id: "vi/titan/identifiers"
slug: "/vi/docs/titan/identifiers"
title: "Định danh"
description: "Nên dùng trình tạo ID nào trong từng trường hợp, và lý do trình tạo mặc định được sắp xếp theo thời gian."
locale: "vi"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Định danh {#identifiers}

`@omnitron-dev/titan/utils` cung cấp tám trình tạo ID. Chúng khác nhau ở các đặc tính đảm bảo, và sự khác biệt này đặc biệt quan trọng khi ID được dùng làm khóa trong cơ sở dữ liệu.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — lựa chọn mặc định cho các bản ghi lưu trữ {#generateuuidv7--the-default-for-stored-rows}

Đây là UUIDv7 theo chuẩn RFC 9562: gồm dấu thời gian 48-bit tính theo mili-giây, 4-bit phiên bản, bộ đếm 12-bit, 2-bit biến thể và 62 bit ngẫu nhiên (tổng cộng 128 bit). Từ cấu trúc này có hai đặc tính nổi bật, và cả hai đều rất đáng giá.

**Sắp xếp theo thời gian tạo ngay ở dạng chuỗi.** `01a07bd1-66a7-7c7a-…` — phần hex ở đầu chính là dấu thời gian, nên thứ tự từ điển cũng chính là thứ tự thời gian. Một chỉ mục B-tree dùng khóa này sẽ nối thêm vào một phía thay vì ghi rải rác vào các trang ngẫu nhiên — đây là điểm khác biệt giữa một trang lá nóng (hot leaf page) và một chỉ mục bị phân mảnh. Dùng UUIDv4 làm khóa chính sẽ đánh mất tính cục bộ này một cách vô ích.

**Đơn điệu tăng trong cùng một tiến trình.** Trong cùng một mili-giây, bộ đếm sẽ tăng dần (4096 giá trị mỗi ms). Khi bộ đếm bị tràn, dấu thời gian sẽ tự động tăng thêm một đơn vị thay vì lặp lại — nhờ đó thứ tự vẫn được bảo toàn ngay cả khi có lưu lượng đột biến nhanh hơn độ phân giải của đồng hồ hệ thống.

Đã đo kiểm thực tế, không chỉ suy luận: 20 000 lần gọi liên tiếp cho ra kết quả đã được sắp xếp sẵn và không có giá trị trùng lặp.

Tính ngẫu nhiên được lấy từ `node:crypto`, rút từ một vùng đệm 640 byte được nạp lại sau mỗi ~64 ID, nhờ vậy một đợt gọi dồn dập chỉ tốn một lần syscall thay vì sáu mươi bốn lần.

`generateUuid()` là tên bí danh cho hàm này. Hãy ưu tiên dùng tên tường minh — chỉ riêng `Uuid` thường khiến đa số mọi người mặc định hiểu là "v4", trong khi phiên bản lại chính là điểm cốt lõi ở đây.

## Các trình tạo còn lại {#the-rest}

| Hàm                          | Định dạng                       | Mục đích sử dụng                                  |
| ---------------------------- | ------------------------------- | ------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (từ một v7)     | một lần phân giải DI — cũng sắp xếp theo thời gian |
| `generateConnectionId()`     | `conn_` + 16 hex                | một kết nối truyền tải                            |
| `generateTraceId()`          | 32 hex                          | trace-id của W3C Trace Context                    |
| `generateSpanId()`           | 16 hex                          | span-id của W3C Trace Context                     |
| `generateLockValue()`        | 32 hex                          | giá trị fencing của khóa phân tán                 |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex            | bất kỳ trường hợp nào khác cần thẻ dễ đọc         |

Độ dài của trace và span không phải là lựa chọn mang tính thẩm mỹ: chuẩn W3C Trace Context quy định cố định lần lượt là 16 và 8 byte, nên mọi giá trị có độ dài khác đều sẽ bị tất cả các bên tiêu thụ header từ chối.

`generateLockValue()` được thiết kế cố ý là ngẫu nhiên thay vì sắp xếp theo thời gian. Giá trị khóa được so sánh bằng khi giải phóng khóa — mục đích là để không ai có thể đoán hoặc tái tạo lại được nó, còn việc sắp xếp theo thứ tự chẳng khác nào mở đường cho việc thử đoán.

## Cách lựa chọn {#choosing}

Hãy dùng `generateUuidV7()` cho bất kỳ dữ liệu nào được lưu vào bảng cơ sở dữ liệu. Dùng ID hex có tiền tố cho các đối tượng tồn tại trong bộ nhớ hoặc trong dòng log, nơi người đọc sẽ dễ nhận biết ngay đó là loại đối tượng gì. Chỉ dùng các hàm hỗ trợ trace và span đúng cho giao thức của chúng.

Đối với các ID an toàn cho URL và ngắn hơn UUID — như liên kết chia sẻ, tên định danh công khai — hãy xem [`@omnitron-dev/cuid`](../utilities/cuid.md): chỉ 16 ký tự base36 so với 36 ký tự của UUID, không có dấu gạch ngang cần escape hay dễ bị chọn sót khi nhấp đúp chuột.

Thứ bạn đánh đổi là tính thứ tự, và điều này cần được giải thích chính xác lý do. `cuid()` đưa `Date.now()` (cùng với salt, bộ đếm và dấu vân tay máy chủ) qua hàm băm SHA3-512, rồi xuất ra một chữ cái đầu ngẫu nhiên theo sau bởi một lát cắt base36 của chuỗi băm đó — không có chuỗi con dấu thời gian nào được nhúng trực tiếp vào ID, nên các ID liên tiếp không được sắp xếp theo trình tự thời gian. Kết quả đo thực tế: 5 000 ID tạo liên tiếp cho ra kết quả không theo thứ tự, trong khi 20 000 UUIDv7 cho ra kết quả đã được sắp xếp sẵn.

Bạn cũng đánh đổi *định dạng*: kiểu cột `uuid` trong Postgres, cùng mọi công cụ nhận diện cấu trúc này.

Tóm lại: dùng cuid ở nơi ID được con người đọc hoặc nhập, và dùng `generateUuidV7()` ở nơi ID đóng vai trò là khóa.
