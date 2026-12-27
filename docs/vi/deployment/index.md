---
sidebar_position: 1
id: "vi/deployment/index"
slug: "/vi/docs/deployment"
title: "Triển khai"
description: "Xem trước thay đổi của stack, xác minh bản phát hành trên từng tiến trình và lập kế hoạch quay lui vẫn giữ nguyên dữ liệu ghi mới."
locale: "vi"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Triển khai một bản phát hành {#deploy-a-release}

Đối với một stack Omnitron hiện có, hãy xác định bản phát hành đang cài đặt và xem trước bản tiếp theo trước khi dừng bất kỳ thành phần nào. Với lần cài đặt đầu tiên, hãy [chọn môi trường đích](#choose-your-path) và [đăng ký dự án cùng stack](../omnitron/projects.md).

## Kiểm tra một stack hiện có {#inspect-a-stack}

Trong các ví dụ sau, `example` là tên dự án và `test` là tên stack. Hãy thay thế bằng các tên đã đăng ký trên controller của bạn. Các lệnh này chỉ đọc trạng thái.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Bằng chứng | Thông tin cho biết | Bước kiểm tra tiếp theo |
| --- | --- | --- |
| Danh mục phát hành | Những bản build nào đang khả dụng | Mở manifest bằng `omnitron release show` kèm ID bản phát hành |
| Bản phát hành đã chọn | Bản build nào controller dự định chạy | So sánh generation của node, manifest và ứng dụng thực tế |
| Tình trạng tiến trình | Những thành phần phụ thuộc nào đang phản hồi | Thử gửi yêu cầu đến route hướng người dùng qua gateway thông thường |

Lệnh `release status` chưa đầy đủ sẽ thoát với mã `2`. Hãy xử lý các bằng chứng còn thiếu trước khi sử dụng kết quả trong tự động hóa. [Tài liệu tham khảo CLI](../omnitron/cli.md#releases) cũng hướng dẫn cách kiểm tra các gói lưu trữ đã cài đặt.

## Xem trước thay đổi {#preview-the-change}

Chọn một [bản phát hành đã đạt chuẩn](../omnitron/releases.md#deploy-a-qualified-release). Đặt biến `RELEASE_ID` trong shell của bạn bằng đúng ID trong danh mục. Chỉ riêng một Git commit không thể xác định được runtime đích, manifest hay các bước kiểm tra build đã thành công.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Nếu controller cần tải gói lưu trữ, hãy dùng **Fetch and verify** trong Console hoặc chạy `omnitron stack prepare-release` với cùng dự án, stack và ID bản phát hành. Bước chuẩn bị có thể ghi vào danh mục. Hãy lặp lại các bước kiểm tra sau khi hoàn tất.

Xem xét bên nhận (recipient), bản phát hành, hạ tầng, lịch sử migration và đường quay lui. Khi yêu cầu phê duyệt triển khai, hãy sử dụng chính xác hành động do controller trả về. Kiểm tra lại nếu lựa chọn thay đổi hoặc bản rà soát đã hết hạn trước khi áp dụng. Xem thêm [quy tắc khởi động và dừng](../omnitron/cli.md#stack-management).

## Theo dõi quá trình khởi chạy {#follow-the-launch}

Mở mục **Deployments** của dự án trong Console và chọn stack đích. Giữ nguyên màn hình hoạt động đó qua các lần thử lại. Từ terminal, kiểm tra riêng quá trình truyền tải và các ứng dụng đang chạy.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Nếu kết nối bị ngắt, hãy [kiểm tra bằng chứng phía bên nhận](../omnitron/releases.md#remote-start-evidence) trước khi thử lại. Khi mọi generation dự kiến đều đã chạy, hãy xác minh ID bản phát hành, manifest và trạng thái sẵn sàng trên bên nhận. Sau đó kiểm thử một yêu cầu thực tế đi qua gateway. Riêng việc truyền tải hoàn tất mới chỉ xác nhận đã giao gói thành công.

## Chọn hướng triển khai {#choose-your-path}

| Môi trường đích | Bắt đầu tại đây |
| --- | --- |
| Máy chủ hoặc VM Linux | [Chạy với systemd](./bare-metal.md) |
| Container trên một máy chủ đơn lẻ | [Docker Compose](./docker.md) |
| Cụm sử dụng bộ lập lịch bên ngoài | [Kubernetes](./kubernetes.md) |
| Nền tảng ứng dụng được quản lý | [PaaS](./paas.md) |

Chọn một đơn vị quản lý duy nhất cho mỗi tiến trình. Nếu nền tảng bên ngoài giám sát trực tiếp một dịch vụ, hãy sử dụng cơ chế rollout và rollback của chính nền tảng đó cho dịch vụ ấy.

## Danh sách kiểm tra vận hành {#cross-cutting-concerns}

### Những gì bạn đóng gói phát hành {#what-you-ship}

Giữ các gói lưu trữ đạt chuẩn, manifest, khai báo dự án và tài nguyên tĩnh đi cùng nhau. Ghi lại commit mã nguồn, nền tảng và runtime. [Xác minh đích build](../omnitron/releases.md#match-the-execution-target) trước khi chuyển bản phát hành.

### Những gì môi trường đích cung cấp {#what-you-provide-at-the-target}

Kiểm tra [phiên bản Node.js](../getting-started/installation.md#prerequisites), dung lượng đĩa và quyền truy cập tới từng cơ sở dữ liệu, bộ nhớ đệm (cache) và kho lưu trữ đối tượng (object store) đã khai báo. Ghi lại định danh của các persistent volume trước khi thay thế bất kỳ container nào.

### Biến môi trường {#environment-variables--the-canonical-set}

| Thiết lập | Phạm vi |
| --- | --- |
| `OMNITRON_HOME` | Trạng thái phiên bản (instance state). Dùng cùng một thư mục cho dịch vụ và CLI của nó. |
| `OMNITRON_RELEASES_DIR` | [Thư mục lưu trữ bản phát hành](../omnitron/releases.md#choose-build-storage) dạng đường dẫn tuyệt đối đang tồn tại |
| Biến ứng dụng | Được định nghĩa bởi nguồn cấu hình và tiền tố môi trường của từng dịch vụ |

### Nhật ký và chỉ số {#logs-and-metrics}

Sử dụng [trạng thái node](../omnitron/cli.md#check-a-running-node) để đối chiếu bản build theo vai trò, các tiến trình và thời điểm quan sát. So sánh nhật ký ứng dụng với giai đoạn gặp lỗi và cùng một generation. Chỉ riêng một endpoint quản lý ở trạng thái khỏe mạnh không thể xác nhận ứng dụng đã sẵn sàng.

### Thông tin bí mật (Secrets) {#secrets}

Không đưa thông tin xác thực vào mã nguồn phát hành, nhật ký và các ví dụ triển khai. Cấu hình trình quản lý secret của môi trường đích và xác minh quyền truy cập bằng tài khoản dịch vụ (service account).

### Migration cơ sở dữ liệu {#migrations}

Đối chiếu [lịch sử migration](../omnitron/releases.md#inspect-migration-provenance) với schema thực tế đang chạy. Diễn tập kịch bản gián đoạn và quay lui sau khi đã có dữ liệu ghi mới. Khởi động với cờ `--infrastructure preserve` sẽ bỏ qua bước thiết lập và migration. Hãy sử dụng kế hoạch đối soát đã được rà soát khi bản phát hành yêu cầu một trong hai bước này.

### Sao lưu {#backups}

Kiểm tra `omnitron backup list` và `omnitron backup schedules`. Ghi lại cơ sở dữ liệu, chủ sở hữu, dấu thời gian và đích khôi phục đã được kiểm thử. Khi không truyền tham số cơ sở dữ liệu, `omnitron backup create` sẽ nhắm tới toàn bộ các cơ sở dữ liệu của stack được cấp phát cục bộ. Xem thêm [phạm vi sao lưu và kiểm tra khôi phục](../omnitron/cli.md#backups).

### Tính sẵn sàng trong quá trình phát hành {#zero-downtime-deploys}

Tải lại worker và triển khai stack có tác động khác nhau. Hãy xem trước thao tác dừng bằng `omnitron stack stop example test --dry-run` khi cần dừng hệ thống. Rà soát toàn bộ ứng dụng và container bị ảnh hưởng. Dự trù thời gian cho việc khôi phục cơ sở dữ liệu, nạp bộ nhớ đệm và kiểm tra các thành phần phụ thuộc trước khi ấn định khung thời gian bảo trì.

### Đa vùng (Multi-region) {#multi-region}

Bắt đầu từ một môi trường đích trước. Xác minh bản phát hành và luồng xử lý yêu cầu thông thường tại đó trước khi thay đổi vùng khác. Lập tài liệu mô tả cách các vùng chia sẻ dữ liệu và bản sao nào nhận thao tác ghi.

### Danh sách kiểm tra khả năng quan sát {#observability-checklist}

- So sánh bản phát hành đã chọn và bản phát hành đang chạy cho từng ứng dụng.
- Xác nhận generation của tiến trình ổn định và theo dõi số lần khởi động lại qua nhiều lần thăm dò.
- Xác minh các thành phần phụ thuộc và một yêu cầu người dùng đi qua cổng vào (ingress) thông thường.

### Danh sách kiểm tra bảo mật {#security-checklist-deploy-time}

- Xác nhận danh tính bên nhận và phạm vi quyền truy cập cho thao tác triển khai.
- Giữ các giao diện quản trị nằm trên mạng quản lý dự kiến.
- Kiểm tra mã băm (digest) của bản phát hành và nguồn gốc của các thành phần khôi phục.

### Quay lui (Rollback) {#rollback}

Chọn bản phát hành đạt chuẩn gần nhất có khả năng đọc được schema **hiện tại** và các bản ghi mới. Lặp lại [bước xem trước](#preview-the-change) với ID bản phát hành đó và bên nhận hiện tại. Nếu thao tác này có nguy cơ làm mất dữ liệu ghi mới, hãy dùng bản phát hành khôi phục tương thích đã kiểm thử hoặc dừng lại để rà soát kế hoạch khôi phục dữ liệu.

Áp dụng hành động đã được rà soát và lặp lại [bước xác minh khởi chạy](#follow-the-launch). Các lệnh cũ theo từng ứng dụng sẽ từ chối việc triển khai và quay lui. [Xem hành vi của CLI](../omnitron/cli.md#stack-deployment-and-rollback).

## Giữ sẵn các hướng dẫn theo từng môi trường {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) trình bày chi tiết việc cập nhật dịch vụ.
[Kubernetes](./kubernetes.md#topology) giải thích controller nào quản lý từng tiến trình.

## Xem thêm {#see-also}

- [Xây dựng và kiểm tra bản phát hành](../omnitron/releases.md#build-and-inspect)
- [Kiến trúc node và fleet](../omnitron/architecture.md)
- [Vận hành dự án và stack](../omnitron/projects.md)
