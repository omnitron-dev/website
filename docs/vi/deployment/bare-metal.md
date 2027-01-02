---
sidebar_position: 5
id: "vi/deployment/bare-metal"
slug: "/vi/docs/deployment/bare-metal"
title: "Linux với systemd"
description: "Xác định phạm vi dịch vụ, chuẩn bị giám sát và xác minh bản phát hành trên máy chủ hoặc máy ảo Linux."
locale: "vi"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Chạy Omnitron trên Linux với systemd {#run-omnitron-on-linux-with-systemd}

Bắt đầu với tài khoản dịch vụ và thư mục instance của nó. Trên một máy chủ hiện có,
hãy kiểm tra bản cài đặt hiện tại trước khi thay đổi các unit, runtime hoặc lựa
chọn ứng dụng. Lưu giữ các bản dựng vai trò và ID bản phát hành ứng dụng hiện tại
để phục hồi khi cần.

## Cấu trúc liên kết {#topology}

Trong [chế độ thường trú](../omnitron/architecture.md#component-map), systemd giám sát
owner và guardian. Guardian giám sát backend. Owner chạy các tiến trình ứng dụng,
giúp chúng có thể duy trì hoạt động qua một lần bàn giao backend tương thích.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Kiểm tra chế độ thực tế bằng `omnitron status`. Một daemon độc lập có thể chỉ có
một dịch vụ duy nhất. Hãy sử dụng thông tin vai trò do bản cài đặt của bạn báo cáo.

## Điều kiện tiên quyết {#prerequisites}

- Kiểm tra [các yêu cầu về runtime](../getting-started/installation.md#prerequisites)
  cho CLI và các ứng dụng.
- Chọn một tài khoản và một thư mục instance lưu trữ bền vững. Sử dụng cùng
  `OMNITRON_HOME` khi bạn kiểm tra instance đó.
- Kiểm tra dung lượng đĩa cho runtime mới, bản phát hành được giữ lại và dữ liệu
  phục hồi. Xác nhận rằng tài khoản dịch vụ có quyền đọc cấu hình ứng dụng.

```bash
node --version
omnitron --version
omnitron service status
```

## Chuyển giao bản dựng {#ship-the-build}

Biên dịch và kiểm chuẩn ứng dụng trên một đích tương thích.
[Chuẩn bị bản phát hành](../omnitron/releases.md#deploy-a-qualified-release)
trên controller và xác minh nút nhận. Một bản phát hành ứng dụng và Omnitron
runtime có danh tính và quy trình cập nhật tách biệt.

## Chọn phạm vi dịch vụ {#systemd-unit}

| Phạm vi | Thư mục unit | Ranh giới vận hành |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Được quản lý bởi user manager của tài khoản dịch vụ |
| `system` | `/etc/systemd/system/` | Cài đặt cấp máy chủ với sự xem xét của quản trị viên |

Đối với một bản cài đặt thường trú hiện có với một sealed runtime đã được chọn,
hãy chuẩn bị các định nghĩa dịch vụ đề xuất theo phạm vi dự định. Ví dụ này sử dụng
user manager. Quá trình chuẩn bị sẽ ghi ra một kế hoạch và không làm gián đoạn các
tiến trình đang chạy.

```bash
omnitron service install --scope user --prepare
```

Kiểm tra các mã băm runtime, phạm vi và danh tính instance. Một owner được chọn
độc lập phải đáp ứng các yêu cầu của backend. Đối với một máy chủ Linux trống
đang được cấp phát làm resident system slave với tài khoản chuyên biệt, chỉ khởi
tạo chính sách resident slave (`omnitron service initialize-system-slave --check`
sau đó là `<review>`), chạy `omnitron service install --scope system --prepare`,
công bố bản ghi giám sát riêng tư đầu tiên (`omnitron service publish-initial-system-plan
--check` sau đó là `<review>`), và để quản trị viên root xem xét cũng như cài đặt
cặp unit `/etc/systemd/system` đang dừng bằng `omnitron service
system-pair-initial review|install|observe --publication <base64url>` trong một môi
trường sạch. Xem [chuẩn bị dịch vụ và cặp unit hệ
thống](../omnitron/cli.md#omnitron-service-installuninstallstatus) và
[triển khai hệ thống Linux](../omnitron/cluster.md#linux-system-delivery) để biết
các bước dành cho tài khoản Linux chuyên biệt và quản trị viên.

## Kích hoạt và xác minh {#enable--start}

Đối với phạm vi user ở trên, việc cài đặt sử dụng `omnitron service install --scope user`.
Chỉ cài đặt sau khi đã xem xét kế hoạch và hoàn tất mọi thao tác tắt dịch vụ cần thiết.
Nếu bạn đã cung cấp mã băm owner trong quá trình chuẩn bị, hãy cung cấp cùng mã băm đó
khi cài đặt. Giữ nguyên kế hoạch và runtime trước đó cho đến khi nghiệm thu xong.

Đọc lại kết quả dưới cùng tài khoản đó.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Đối với phạm vi system, hãy kiểm tra system manager mà không dùng `--user`. Đối chiếu
các commit của owner, guardian và backend với kế hoạch. Điều tra bất kỳ quan sát owner
nào bị thiếu hoặc lỗi thời trước khi thay đổi các ứng dụng.

## Thiết lập cơ sở dữ liệu {#database-setup}

Xác định cơ sở dữ liệu và volume được sử dụng bởi từng dịch vụ. So sánh schema
trực tiếp với [lịch sử migration](../omnitron/releases.md#inspect-migration-provenance).
Kiểm thử quá trình phục hồi trên một bản sao cô lập trước khi chấp nhận thay đổi schema.

## Reverse proxy {#reverse-proxy-nginx}

Định tuyến hostname công khai tới application gateway dự kiến. Giữ cho listener
quản lý ở trạng thái riêng tư. Xác minh một yêu cầu người dùng thông thường qua
tuyến công khai và thực hiện kiểm tra mức độ sẵn sàng riêng cho từng thành phần
phụ thuộc.

## Chứng chỉ TLS {#tls-via-lets-encrypt}

Sử dụng nhà cung cấp chứng chỉ đã được cấu hình cho ingress của bạn. Xác nhận
hostname, chuỗi chứng chỉ và đường dẫn gia hạn từ bên ngoài máy chủ sau khi thay
đổi proxy.

## Cập nhật {#updating}

| Thay đổi | Quy trình |
| --- | --- |
| Mã ứng dụng | [Xem xét và khởi chạy bản phát hành](./index.md#preview-the-change) |
| Chỉ backend | Kiểm tra [danh tính vai trò và bàn giao](../omnitron/architecture.md#component-map) và xác minh rằng các thế hệ ứng dụng vẫn duy trì hoạt động |
| Owner hoặc guardian | Xem xét định nghĩa dịch vụ, thời gian ngừng hoạt động, dữ liệu được giữ lại và kế hoạch quay lui trước khi thay thế các vai trò |

Nếu kết nối quản lý bị ngắt, hãy [kiểm tra lần thực hiện hiện tại](../omnitron/releases.md#remote-start-evidence)
trước khi gửi thay đổi thứ hai. Một owner mới có thể cần xác minh hoặc cài đặt lại
các artifact ứng dụng đã chọn. Xác nhận việc triển khai trên nút nhận.

## Sao lưu {#backups}

Kiểm tra [lịch trình và kết quả sao lưu thực tế](../omnitron/cli.md#backups)
trên daemon chịu trách nhiệm cho từng cơ sở dữ liệu. Đưa các volume bên ngoài vào
kế hoạch phục hồi. Chỉ chuyển đổi bản phát hành thôi sẽ không thể khôi phục nội dung
cơ sở dữ liệu.

## Cụm nhiều máy chủ {#multi-server-fleet}

Đối với mỗi máy chủ, hãy chạy [các kiểm tra trạng thái từ xa](../omnitron/cli.md#check-a-running-node)
và ghi lại các vai trò hiện tại. Sử dụng [quy trình Fleet](../omnitron/cli.md#fleet-operations)
để thực hiện các thay đổi runtime trên các nút đã đăng ký.

## Giám sát {#monitoring}

Đối chiếu trạng thái dịch vụ với `omnitron stack status example test` cho dự án
và stack đã đăng ký. Kiểm tra cùng khoảng thời gian đó trong nhật ký ứng dụng
và trong journal. Đối với các dịch vụ cấp người dùng, hãy chạy lệnh sau.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Tường lửa {#firewall}

Thống kê các listener thực tế và các client được phép kết nối trên máy chủ này.
Xác minh rằng chỉ ingress dự kiến mới có thể truy cập công khai và tuyến quản lý
hoạt động từ controller.

## Danh sách kiểm tra tăng cường bảo mật {#hardening-checklist}

- Kiểm tra danh tính dịch vụ và quyền truy cập trên các tệp trạng thái và thông tin xác thực của nó.
- Không để thông tin bí mật trong các tệp lưu trữ ứng dụng và nhật ký.
- Xác minh rằng runtime được giữ lại và bản phát hành trước đó vẫn khả dụng.
- Kiểm thử phục hồi với dữ liệu mà người dùng có thể đã ghi sau khi triển khai.

## Khi nào nên chọn máy chủ Linux {#when-bare-metal-beats-dockerk8s}

Hãy chọn mô hình này khi nhóm của bạn tự quản lý máy chủ, lưu trữ, ingress và
phục hồi. Nếu một trình lập lịch đã quản lý các bản sao ứng dụng, hãy sử dụng các
cơ chế kiểm soát vòng đời và tình trạng của nó cho các workload đó.

## Xem thêm {#see-also}

- [Danh sách kiểm tra triển khai](./index.md)
- [Thao tác với dự án và stack](../omnitron/projects.md)
- [Sao lưu và khôi phục dữ liệu](../omnitron/cli.md#backups)
