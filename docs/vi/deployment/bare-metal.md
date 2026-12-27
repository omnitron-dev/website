---
sidebar_position: 5
id: "vi/deployment/bare-metal"
slug: "/vi/docs/deployment/bare-metal"
title: "Linux với systemd"
description: "Xác định phạm vi dịch vụ, chuẩn bị giám sát và xác minh bản phát hành trên máy chủ Linux hoặc máy ảo."
locale: "vi"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Chạy Omnitron trên Linux với systemd {#run-omnitron-on-linux-with-systemd}

Bắt đầu với tài khoản dịch vụ và thư mục instance của nó. Trên máy chủ hiện có,
hãy kiểm tra bản cài đặt hiện tại trước khi thay đổi các unit, runtime hoặc lựa chọn
ứng dụng. Lưu giữ các bản dựng vai trò hiện tại và ID bản phát hành ứng dụng để phục vụ khôi phục.

## Cấu trúc liên kết {#topology}

Trong [chế độ thường trú](../omnitron/architecture.md#component-map), systemd giám sát
owner và guardian. Guardian giám sát backend. Owner chạy các tiến trình ứng dụng,
giúp chúng có thể duy trì hoạt động qua quá trình bàn giao backend tương thích.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Kiểm tra chế độ thực tế bằng `omnitron status`. Một daemon độc lập có thể chỉ có
một dịch vụ duy nhất. Hãy sử dụng thông tin vai trò được báo cáo bởi bản cài đặt của bạn.

## Điều kiện tiên quyết {#prerequisites}

- Kiểm tra [yêu cầu runtime](../getting-started/installation.md#prerequisites)
  cho CLI và các ứng dụng.
- Chọn một tài khoản và một thư mục instance lưu trữ bền vững. Sử dụng cùng một
  `OMNITRON_HOME` khi bạn kiểm tra instance đó.
- Kiểm tra dung lượng đĩa cho runtime mới, bản phát hành được giữ lại và dữ liệu khôi phục.
  Xác nhận rằng tài khoản dịch vụ có quyền đọc cấu hình ứng dụng.

```bash
node --version
omnitron --version
omnitron service status
```

## Chuyển giao bản dựng {#ship-the-build}

Biên dịch và kiểm định ứng dụng trên một hệ thống đích tương thích.
[Chuẩn bị bản phát hành](../omnitron/releases.md#deploy-a-qualified-release)
trên controller và xác minh phía tiếp nhận. Bản phát hành ứng dụng và
runtime Omnitron có danh tính và quy trình cập nhật riêng biệt.

## Chọn phạm vi dịch vụ {#systemd-unit}

| Phạm vi | Thư mục unit | Ranh giới vận hành |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Được quản lý bởi trình quản lý người dùng của tài khoản dịch vụ |
| `system` | `/etc/systemd/system/` | Cài đặt cấp máy chủ có sự xét duyệt của quản trị viên |

Đối với bản cài đặt thường trú hiện có với runtime đóng gói đã chọn, hãy chuẩn bị
các định nghĩa dịch vụ đề xuất theo phạm vi dự kiến. Ví dụ này sử dụng
trình quản lý người dùng. Quá trình chuẩn bị sẽ ghi ra một kế hoạch và không làm gián đoạn các tiến trình đang chạy.

```bash
omnitron service install --scope user --prepare
```

Kiểm tra các mã băm runtime, phạm vi và danh tính instance. Một owner được chọn độc lập
phải đáp ứng các yêu cầu của backend. Xem [chuẩn bị dịch vụ và cặp hệ
thống](../omnitron/cli.md#omnitron-service-installuninstallstatus) để biết các bước
dành cho tài khoản Linux chuyên biệt và quản trị viên.

## Kích hoạt và xác minh {#enable--start}

Đối với phạm vi user ở trên, việc cài đặt sử dụng `omnitron service install --scope user`.
Chỉ cài đặt sau khi đã xem xét kế hoạch và hoàn tất mọi bước tắt dịch vụ cần thiết.
Nếu bạn đã cung cấp mã băm owner trong quá trình chuẩn bị, hãy cung cấp lại đúng mã băm đó khi cài đặt.
Giữ lại kế hoạch và runtime trước đó cho đến khi nghiệm thu hoàn tất.

Đọc lại kết quả bằng chính tài khoản đó.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Đối với phạm vi system, hãy kiểm tra trình quản lý hệ thống mà không dùng `--user`. Đối chiếu commit của owner,
guardian và backend với kế hoạch. Điều tra mọi trạng thái quan sát owner bị thiếu hoặc cũ
trước khi thay đổi ứng dụng.

## Thiết lập cơ sở dữ liệu {#database-setup}

Xác định cơ sở dữ liệu và volume được mỗi dịch vụ sử dụng. So sánh schema
đang chạy với [lịch sử migration](../omnitron/releases.md#inspect-migration-provenance).
Kiểm thử khôi phục trên một bản sao cô lập trước khi chấp nhận thay đổi schema.

## Reverse proxy {#reverse-proxy-nginx}

Định tuyến tên miền công khai đến cổng ứng dụng dự kiến. Giữ trình lắng nghe
quản trị ở chế độ riêng tư. Xác minh một yêu cầu người dùng thông thường qua tuyến công khai
và thực hiện kiểm tra mức độ sẵn sàng riêng cho từng thành phần phụ thuộc.

## Chứng chỉ TLS {#tls-via-lets-encrypt}

Sử dụng nhà cung cấp chứng chỉ đã cấu hình cho ingress của bạn. Xác nhận tên miền,
chuỗi chứng chỉ và đường dẫn gia hạn từ bên ngoài máy chủ sau khi thay đổi proxy.

## Cập nhật {#updating}

| Thay đổi | Quy trình |
| --- | --- |
| Mã nguồn ứng dụng | [Xem lại và phát hành một bản mới](./index.md#preview-the-change) |
| Chỉ cập nhật backend | Kiểm tra [danh tính vai trò và bàn giao](../omnitron/architecture.md#component-map) và xác minh rằng các thế hệ ứng dụng vẫn duy trì hoạt động |
| Owner hoặc guardian | Xem lại định nghĩa dịch vụ, thời gian gián đoạn, dữ liệu được giữ lại và kế hoạch khôi phục trước khi thay thế các vai trò |

Nếu kết nối quản trị bị ngắt, hãy [kiểm tra lần thực hiện hiện tại](../omnitron/releases.md#remote-start-evidence)
trước khi thực hiện thay đổi thứ hai. Một owner mới có thể cần xác minh hoặc cài đặt lại
các artifact ứng dụng đã chọn. Xác nhận triển khai trên phía tiếp nhận.

## Sao lưu {#backups}

Kiểm tra [lịch trình và kết quả sao lưu thực tế](../omnitron/cli.md#backups)
trên daemon chịu trách nhiệm cho từng cơ sở dữ liệu. Đưa các volume bên ngoài vào
kế hoạch khôi phục. Chỉ chuyển đổi bản phát hành không thể khôi phục nội dung cơ sở dữ liệu.

## Cụm nhiều máy chủ {#multi-server-fleet}

Đối với mỗi máy chủ, hãy chạy [kiểm tra trạng thái từ xa](../omnitron/cli.md#check-a-running-node)
và ghi lại các vai trò hiện tại. Sử dụng [quy trình Fleet](../omnitron/cli.md#fleet-operations)
để thực hiện thay đổi runtime trên các node đã đăng ký.

## Giám sát {#monitoring}

So sánh trạng thái dịch vụ với `omnitron stack status example test` cho
dự án và stack đã đăng ký. Kiểm tra cùng khoảng thời gian trong nhật ký ứng dụng
và trong journal. Đối với các dịch vụ user, hãy chạy lệnh sau.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Tường lửa {#firewall}

Kiểm kê các trình lắng nghe thực tế và các client được phép trên máy chủ này. Xác minh rằng
chỉ có ingress dự kiến mới có thể truy cập công khai và tuyến quản trị
hoạt động từ controller.

## Danh sách kiểm tra tăng cường bảo mật {#hardening-checklist}

- Kiểm tra danh tính dịch vụ và quyền truy cập trên các tệp trạng thái và tệp thông tin xác thực của nó.
- Không đưa secret vào các tệp lưu trữ ứng dụng và nhật ký.
- Xác minh rằng runtime được giữ lại và bản phát hành trước đó vẫn khả dụng.
- Kiểm thử khôi phục với dữ liệu mà người dùng có thể đã ghi sau khi triển khai.

## Khi nào nên chọn máy chủ Linux {#when-bare-metal-beats-dockerk8s}

Hãy chọn mô hình này khi nhóm của bạn tự quản lý máy chủ, lưu trữ, ingress và
khôi phục. Nếu một trình điều phối đã quản lý các bản sao ứng dụng, hãy sử dụng cơ chế kiểm soát vòng đời
và kiểm tra sức khỏe của trình điều phối đó cho các khối lượng công việc này.

## Xem thêm {#see-also}

- [Danh sách kiểm tra triển khai](./index.md)
- [Thao tác dự án và stack](../omnitron/projects.md)
- [Sao lưu và khôi phục dữ liệu](../omnitron/cli.md#backups)
