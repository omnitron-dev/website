---
id: "vi/getting-started/developer-map"
slug: "/vi/docs/getting-started/developer-map"
title: "Bản đồ nhà phát triển"
description: "Lộ trình trực tiếp từ tác vụ phát triển đến hướng dẫn, tài liệu tham chiếu API và bước kiểm chứng."
locale: "vi"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Bản đồ nhà phát triển {#developer-map}

Chọn tác vụ bạn đang thực hiện lúc này. Mỗi lộ trình kết nối một hướng dẫn thực hành với
tài liệu tham chiếu cần thiết khi ứng dụng trở nên phức tạp hơn.

## Xây dựng backend {#build-a-backend}

| Tác vụ | Hướng dẫn | Kiểm chứng |
| --- | --- | --- |
| Cấu hình quyền truy cập gói | [Thiết lập registry](./package-registry.md) | Đọc metadata của gói và kiểm tra máy chủ lưu trữ archive |
| Khởi chạy một dịch vụ | [Bắt đầu nhanh](./quickstart.md) · [Vòng đời](../titan/application/lifecycle.md) | Biên dịch, thực hiện một lệnh gọi RPC, dừng gọn gàng |
| Tổ chức các dependency | [Hệ thống module](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Phân giải đồ thị và kiểm thử các bản ghi đè |
| Lưu trữ dữ liệu | [Cơ sở dữ liệu](../titan/modules/database.mdx) | Chạy migration và kiểm thử rollback giao dịch |
| Xác thực lời gọi | [Cấp phát token](../auth/token-issuance.md) · [Xác thực RPC](../titan/netron/authentication.md) | Kiểm thử trường hợp thiếu, hết hạn và không đủ quyền trong thông tin xác thực |
| Cô lập tenant | [Guard ngữ cảnh](../titan/modules/rls.md) · [Cơ sở dữ liệu](../titan/modules/database.mdx) | Thử đọc và ghi xuyên tenant |
| Điều phối công việc | [Khóa](../titan/modules/lock.mdx) · [Bộ lập lịch](../titan/modules/scheduler.mdx) | Kiểm thử mất khóa, tác vụ chồng chéo và tắt hệ thống |
| Phục hồi từ dependency | [Khả năng chịu lỗi](../titan/resilience/overview.md) | Diễn tập quá thời gian chờ, cạn kiệt tài nguyên và phục hồi |

## Xây dựng giao diện {#build-an-interface}

| Tác vụ | Hướng dẫn | Kiểm chứng |
| --- | --- | --- |
| Gọi RPC từ bất kỳ UI nào | [Browser client](../frontend/netron/browser.md) | Kết nối, gọi, xử lý lỗi có kiểu rõ ràng, ngắt kết nối |
| Truy vấn từ React | [React bindings](../frontend/netron/react.md) · [Bộ nhớ đệm](../frontend/netron/caching.md) | Đang tải, rỗng, lỗi, mutation và vô hiệu hóa cache |
| Kết hợp thành màn hình | [Component Prism](../frontend/prism/components.md) · [Bố cục](../frontend/prism/layouts.md) | Điều hướng bằng bàn phím và khung nhìn hẹp |
| Thu thập dữ liệu nhập | [Biểu mẫu](../frontend/prism/forms.md) | Xác thực phía client và từ chối từ phía server |
| Lưu trữ tùy chọn | [Trạng thái](../frontend/prism/state.md) · [Giao diện](../frontend/prism/theme.md) | Hydrate và migration trạng thái đã lưu |
| Gọi một REST endpoint | [HTTP client](../frontend/prism/http.md) | Hủy yêu cầu và chính sách thử lại tường minh |
| Tùy chỉnh mã nguồn component | [Prism CLI](../frontend/prism/cli.md) | Xem xét mã đã sao chép và diff với registry |
| Kiểm tra khả năng truy cập | [Khả năng truy cập](../frontend/prism/accessibility.md) | Focus, nhãn, cả hai theme và thu phóng |

## Kiểm thử và vận hành {#test-and-operate}

| Tác vụ | Hướng dẫn | Kiểm chứng |
| --- | --- | --- |
| Kiểm thử một module | [Kiểm thử](../testing/index.md) · [Hàm hỗ trợ kiểm thử](../testing/testing-package.md) | Chờ dọn dẹp xong; cô lập trạng thái và bộ lưu trữ |
| Giám sát ứng dụng | [Vận hành](../omnitron/overview.md) · [Cấu hình](../omnitron/configuration.md) | Tình trạng hoạt động, hành vi khởi động lại và tắt ứng dụng |
| Phát hành bản release | [Vòng đời phát hành](../omnitron/releases.md) | Đóng gói, kiểm duyệt, triển khai, chứng thực và diễn tập rollback |
| Chẩn đoán bản triển khai | [CLI](../omnitron/cli.md) · [Khả năng quan sát](../omnitron/observability.md) | Kiểm tra runtime thực tế và các kết quả chẩn đoán của nó |
| Chuẩn bị cho production | [Mức độ sẵn sàng](../deployment/production-readiness.md) | Diễn tập các quy trình xử lý sự cố và phục hồi |

## Tạo dự án và tự động hóa công việc {#projects-and-automation}

| Tác vụ | Hướng dẫn | Kiểm chứng |
| --- | --- | --- |
| Chọn mẫu khởi tạo | [Dự án và stack](../omnitron/projects.md#choose-a-project) | Chạy dịch vụ được sinh ra, thao tác cơ sở dữ liệu hoặc tác vụ Xec |
| Kết nối nhóm agent | [Agent Studio](../omnitron/studio.md#team-room) | Giao một tác vụ có giới hạn và kiểm tra kết quả trong phòng dự án |
| Phản hồi sự kiện trên máy chủ | [Luồng sự kiện](../omnitron/flows.md#disk-space) | Xem trước các chỉ số bình thường, sắp hết dung lượng và phục hồi trước khi kích hoạt |
| Kiểm tra lượt chạy bị gián đoạn | [Pipeline](../omnitron/automation.md) | So sánh kết quả từng bước với biên nhận từ xa trước khi tiếp tục |

## Tìm chính xác API {#find-the-exact-api}

Sử dụng [danh mục gói](../reference/packages.md) để chọn dependency
và [danh mục API](../reference/api-index.mdx) để tìm đường dẫn export hoặc
import. [Bản đồ module](../titan/modules/module-map.mdx) giải thích cách kết hợp thành phần.
[Bảng thuật ngữ](../reference/glossary.md) giúp làm rõ các thuật ngữ.

Các trang được gắn nhãn **Design RFC** mô tả kiến trúc ứng dụng cần
triển khai bổ sung. Hãy đọc tài liệu tham chiếu của module đã phát hành trước khi
áp dụng cấu trúc mã nguồn của một RFC.
