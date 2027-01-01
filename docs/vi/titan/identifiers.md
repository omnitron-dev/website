---
sidebar_position: 6
id: "vi/titan/identifiers"
slug: "/vi/docs/titan/identifiers"
title: "Định danh"
description: "Nên dùng bộ sinh ID nào, và lý do giá trị mặc định được sắp xếp theo thời gian."
locale: "vi"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Định danh {#identifiers}

`@omnitron-dev/titan/utils` cung cấp tám bộ sinh ID. Chúng khác nhau ở những gì được đảm bảo, và sự khác biệt đó quan trọng nhất khi ID trở thành khóa cơ sở dữ liệu.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — mặc định cho các hàng được lưu trữ {#generateuuidv7--the-default-for-stored-rows}

Một UUIDv7 chuẩn RFC 9562: dấu thời gian 48-bit tính bằng mili-giây, 4-bit phiên bản, bộ đếm 12-bit, 2-bit biến thể (variant) và 62 bit ngẫu nhiên (tổng cộng 128 bit). Từ đó sinh ra hai đặc tính, và cả hai đều rất đáng giá.

**Sắp xếp theo thời gian tạo dưới dạng chuỗi.** `01a07bd1-66a7-7c7a-…` — phần hex đứng đầu chính là dấu thời gian, nên thứ tự từ điển cũng chính là thứ tự thời gian. Một cây B-tree dùng nó làm khóa sẽ ghi nối tiếp vào một phía thay vì ghi rải rác vào các trang ngẫu nhiên; đó là sự khác biệt giữa một trang lá nóng (hot leaf page) và một chỉ mục phân mảnh. Khóa chính UUIDv4 đánh mất tính cục bộ đó một cách vô ích.

**Tăng đơn điệu trong phạm vi một tiến trình.** Trong cùng một mili-giây, bộ đếm sẽ tăng dần (4096 giá trị mỗi ms). Khi bộ đếm tràn, dấu thời gian sẽ tăng thêm 1 thay vì lặp lại — nhờ đó thứ tự vẫn được giữ nguyên ngay cả khi tốc độ tạo đột biến nhanh hơn độ phân giải đồng hồ.

Đã đo đạc thực tế, không phải suy đoán: 20 000 lần gọi liên tiếp trả về kết quả đã được sắp xếp sẵn và không có bản sao trùng lặp.

Tính ngẫu nhiên lấy từ `node:crypto`, được rút từ một pool 640 byte nạp lại sau mỗi ~64 ID, nên một đợt tạo hàng loạt chỉ tốn một syscall thay vì sáu mươi bốn lần.

`generateUuid()` là bí danh (alias) cho hàm này. Hãy ưu tiên dùng tên tường minh — chỉ gọi `Uuid` khiến hầu hết mọi người hiểu nhầm là "v4", trong khi phiên bản mới là điểm mấu chốt.

## Các hàm còn lại {#the-rest}

| Hàm                          | Định dạng                       | Mục đích                                                |
| ---------------------------- | ------------------------------- | ------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 ký tự hex (từ v7)   | một lượt phân giải DI — cũng sắp xếp theo thời gian     |
| `generateConnectionId()`     | `conn_` + 16 ký tự hex          | một kết nối truyền tải (transport connection)           |
| `generateTraceId()`          | 32 ký tự hex                    | trace-id của W3C Trace Context                          |
| `generateSpanId()`           | 16 ký tự hex                    | span-id của W3C Trace Context                           |
| `generateLockValue()`        | 32 ký tự hex                    | giá trị fencing của một khóa phân tán (distributed lock) |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 ký tự hex      | bất kỳ thứ gì khác cần một thẻ dễ đọc                   |

Độ dài của trace và span không phải là lựa chọn theo phong cách: chuẩn W3C Trace Context cố định chúng ở mức 16 và 8 byte, nên bất kỳ giá trị nào có độ dài khác đều bị mọi bên đọc header từ chối.

`generateLockValue()` cố tình dùng giá trị ngẫu nhiên thay vì sắp xếp theo thời gian. Giá trị khóa được so sánh bằng nhau khi giải phóng khóa — mục đích là để không ai có thể đoán hoặc tái tạo lại nó, còn tính thứ tự sẽ vô tình tạo điều kiện cho người ta thử làm điều đó.

## Lựa chọn {#choosing}

Dùng `generateUuidV7()` cho bất kỳ dữ liệu nào được lưu vào bảng. Dùng ID hex có tiền tố cho những thứ chỉ tồn tại trong bộ nhớ hoặc trong dòng log, nơi người đọc sẽ dễ dàng nhận biết đó là loại đối tượng gì. Chỉ dùng các hàm trợ giúp trace và span cho đúng giao thức của chúng.

Đối với các ID an toàn cho URL và ngắn hơn UUID — như liên kết chia sẻ hay handle công khai — hãy xem [`@omnitron-dev/cuid`](../utilities/cuid.md): chỉ 16 ký tự base36 so với 36 ký tự của UUID, không có dấu gạch ngang cần escape hay dễ bị ngắt khi nhấp đúp chuột.

Thứ bạn phải đánh đổi là tính sắp xếp theo thứ tự, và cần hiểu chính xác lý do tại sao. Một cuid CÓ nhúng dấu thời gian dạng base36 — nhưng nằm sau một chữ cái đầu ngẫu nhiên, nên các ID liên tiếp không được sắp xếp theo trình tự thời gian. Thực nghiệm cho thấy: 5 000 ID liên tiếp tạo ra không theo thứ tự, trong khi 20 000 UUIDv7 trả về đã được sắp xếp sẵn.

Bạn cũng mất đi *định dạng* chuẩn: cột `uuid` trong Postgres và mọi công cụ nhận diện được cấu trúc đó.

Tóm lại: dùng cuid ở nơi ID được con người đọc hoặc gõ, dùng `generateUuidV7()` ở nơi ID đóng vai trò là khóa.
