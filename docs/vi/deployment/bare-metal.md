---
sidebar_position: 5
id: "vi/deployment/bare-metal"
slug: "/vi/docs/deployment/bare-metal"
title: "Linux với systemd"
description: "Xác định phạm vi dịch vụ, chuẩn bị cơ chế giám sát và xác minh bản phát hành trên máy chủ hoặc máy ảo Linux."
locale: "vi"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Chạy Omnitron trên Linux với systemd {#run-omnitron-on-linux-with-systemd}

Bắt đầu từ tài khoản dịch vụ và thư mục instance của nó. Trên một máy chủ đã có sẵn, hãy kiểm tra bản cài đặt hiện tại trước khi thay đổi các unit, runtime hoặc lựa chọn ứng dụng. Giữ lại các bản build vai trò hiện tại và ID bản phát hành ứng dụng để phục vụ khôi phục.

## Cấu trúc liên kết {#topology}

Ở [chế độ thường trú](../omnitron/architecture.md#component-map), systemd giám sát owner và guardian. Guardian giám sát backend. Owner chạy các tiến trình ứng dụng, giúp chúng có thể tiếp tục hoạt động qua một lần chuyển giao backend tương thích.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Kiểm tra chế độ thực tế bằng `omnitron status`. Một daemon độc lập có thể chỉ có một dịch vụ duy nhất. Hãy sử dụng thông tin vai trò được báo cáo bởi bản cài đặt của bạn.

## Điều kiện tiên quyết {#prerequisites}

- Kiểm tra [các yêu cầu runtime](../getting-started/installation.md#prerequisites) cho CLI và các ứng dụng.
- Chọn một tài khoản và một thư mục instance lưu trữ bền vững. Sử dụng cùng biến `OMNITRON_HOME` khi bạn kiểm tra instance đó.
- Kiểm tra dung lượng đĩa cho runtime mới, bản phát hành được giữ lại và dữ liệu khôi phục. Xác nhận tài khoản dịch vụ có thể đọc cấu hình ứng dụng.

```bash
node --version
omnitron --version
omnitron service status
```

## Chuyển giao bản build {#ship-the-build}

Build và kiểm chuẩn ứng dụng trên một hệ thống đích tương thích. [Chuẩn bị bản phát hành](../omnitron/releases.md#deploy-a-qualified-release) trên controller và xác minh máy nhận. Bản phát hành ứng dụng và runtime Omnitron có danh tính cũng như quy trình cập nhật tách biệt.

## Chọn phạm vi dịch vụ {#systemd-unit}

| Phạm vi | Thư mục unit | Ranh giới vận hành |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Được quản lý bởi trình quản lý người dùng của tài khoản dịch vụ |
| `system` | `/etc/systemd/system/` | Cài đặt ở cấp máy chủ với bước rà soát của quản trị viên |

Đối với một bản cài đặt thường trú đã có sẵn cùng một runtime niêm phong được chọn, hãy chuẩn bị các định nghĩa dịch vụ đề xuất theo phạm vi dự kiến. Ví dụ này sử dụng trình quản lý người dùng. Bước chuẩn bị sẽ ghi ra một kế hoạch và giữ nguyên các tiến trình đang chạy.

```bash
omnitron service install --scope user --prepare
```

Kiểm tra các mã băm runtime, phạm vi và danh tính instance. Một owner được chọn độc lập phải đáp ứng các yêu cầu của backend. Đối với một máy chủ Debian hoặc Ubuntu x86-64 sạch, bạn có thể phát hành bản phân phối Linux x64 `v24.10.0` đã xác minh trên controller bằng `pnpm exec xec publish-initial-runtime` rồi chạy **Nodes → Install Omnitron** trong Console (thao tác này tạo tài khoản `omnitron` bị khóa tại `/var/lib/omnitron-node`, cài đặt các gói hệ điều hành còn thiếu, bật systemd linger cùng cả hai unit trong `/etc/systemd/system`, xác minh cả ba vai trò và đăng ký cập nhật được quản lý mà không cần Node, npm hay mã nguồn checkout trên máy đích). Ngoài ra, để cấp phép thủ công một máy chủ Linux trống làm system slave thường trú với tài khoản riêng biệt, chỉ khởi tạo chính sách resident slave (`omnitron service initialize-system-slave --check` rồi `<review>`), chạy `omnitron service install --scope system --prepare`, phát hành bản ghi giám sát riêng tư đầu tiên (`omnitron service publish-initial-system-plan --check` rồi `<review>`), và nhờ quản trị viên root rà soát cũng như cài đặt cặp unit đang dừng ở `/etc/systemd/system` bằng `omnitron service system-pair-initial review|install|observe --publication <base64url>` trong một môi trường sạch. Trên một system slave ban đầu chưa chạm tới, không có Docker và không có workload, `omnitron health` sẽ báo cáo Docker ở trạng thái `not-required` cho đến khi Docker hoặc một workload được đưa vào; nếu rootless Docker đã chạy cho tài khoản dịch vụ, lần chuẩn bị hệ thống đầu tiên sẽ ghi lại socket `DOCKER_HOST` đã xác minh của nó. Xem [chuẩn bị dịch vụ và cặp system](../omnitron/cli.md#omnitron-service-installuninstallstatus) và [triển khai hệ thống Linux](../omnitron/cluster.md#linux-system-delivery) để biết các bước dành cho tài khoản Linux riêng biệt và quản trị viên.

## Kích hoạt và xác minh {#enable--start}

Đối với phạm vi người dùng ở trên, việc cài đặt sử dụng `omnitron service install --scope user`. Chỉ cài đặt sau khi đã rà soát kế hoạch và hoàn tất mọi thao tác tắt dịch vụ cần thiết. Nếu bạn đã cung cấp mã băm owner trong bước chuẩn bị, hãy cung cấp cùng mã băm đó khi cài đặt. Giữ nguyên kế hoạch và runtime trước đó sẵn sàng cho đến khi nghiệm thu xong.

Đọc lại kết quả dưới cùng tài khoản đó.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Đối với phạm vi hệ thống, hãy kiểm tra trình quản lý hệ thống mà không dùng `--user`. Đối chiếu các commit của owner, guardian và backend với kế hoạch. Điều tra bất kỳ trạng thái quan sát owner nào bị thiếu hoặc lỗi thời trước khi thay đổi ứng dụng.

## Thiết lập cơ sở dữ liệu {#database-setup}

Xác định cơ sở dữ liệu và volume mà mỗi dịch vụ sử dụng. So sánh schema đang chạy với [lịch sử migration](../omnitron/releases.md#inspect-migration-provenance). Kiểm thử khôi phục trên một bản sao cô lập trước khi chấp nhận thay đổi schema.

## Reverse proxy {#reverse-proxy-nginx}

Định tuyến tên miền công khai tới application gateway dự kiến. Giữ cho listener quản trị ở trạng thái riêng tư. Xác minh một yêu cầu người dùng thông thường đi qua tuyến công khai và một bước kiểm tra readiness riêng cho từng thành phần phụ thuộc.

## Chứng chỉ TLS {#tls-via-lets-encrypt}

Sử dụng nhà cung cấp chứng chỉ đã được cấu hình cho ingress của bạn. Xác nhận tên miền, chuỗi chứng chỉ và luồng gia hạn từ bên ngoài máy chủ sau khi thay đổi proxy.

## Cập nhật {#updating}

| Thay đổi | Quy trình |
| --- | --- |
| Mã nguồn ứng dụng | [Rà soát và khởi chạy bản phát hành](./index.md#preview-the-change) |
| Chỉ cập nhật backend | Kiểm tra [danh tính vai trò và chuyển giao](../omnitron/architecture.md#component-map) và xác minh rằng các thế hệ ứng dụng vẫn tiếp tục chạy ổn định |
| Owner hoặc guardian | Rà soát định nghĩa dịch vụ, thời gian gián đoạn, dữ liệu được giữ lại và kế hoạch hoàn nguyên trước khi thay thế các vai trò |

Nếu kết nối quản trị bị ngắt, hãy [kiểm tra lần thực hiện hiện tại](../omnitron/releases.md#remote-start-evidence) trước khi gửi thay đổi thứ hai. Một owner mới có thể cần xác minh hoặc cài đặt lại các artifact ứng dụng đã chọn. Xác nhận bản triển khai trên máy nhận.

## Sao lưu {#backups}

Kiểm tra [lịch trình và kết quả sao lưu thực tế](../omnitron/cli.md#backups) trên daemon phụ trách từng cơ sở dữ liệu. Đưa các volume bên ngoài vào kế hoạch khôi phục. Chỉ chuyển đổi bản phát hành thôi sẽ không thể khôi phục nội dung cơ sở dữ liệu.

## Cụm nhiều máy chủ {#multi-server-fleet}

Đối với từng máy chủ, chạy các bước [kiểm tra trạng thái từ xa](../omnitron/cli.md#check-a-running-node) và ghi nhận các vai trò hiện tại. Sử dụng [quy trình Fleet](../omnitron/cli.md#fleet-operations) cho các thay đổi runtime trên các node đã đăng ký.

## Giám sát {#monitoring}

Đối chiếu trạng thái dịch vụ bằng `omnitron stack status example test` cho project và stack đã đăng ký. Kiểm tra cùng khoảng thời gian trong log ứng dụng và trong journal. Đối với các dịch vụ cấp người dùng, hãy chạy lệnh sau.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Tường lửa {#firewall}

Kiểm kê các listener thực tế và các client được phép trên máy chủ này. Xác minh rằng chỉ có ingress dự kiến mới có thể truy cập công khai và tuyến quản trị hoạt động từ controller.

## Danh sách kiểm tra tăng cường bảo mật {#hardening-checklist}

- Kiểm tra danh tính dịch vụ và quyền truy cập trên các tệp trạng thái và tệp thông tin xác thực của nó.
- Không đưa bí mật (secrets) vào các tệp lưu trữ ứng dụng và log.
- Xác minh rằng runtime được giữ lại và bản phát hành trước đó vẫn khả dụng.
- Kiểm thử quy trình khôi phục với dữ liệu mà người dùng có thể đã ghi sau khi triển khai.

## Khi nào nên chọn máy chủ Linux {#when-bare-metal-beats-dockerk8s}

Hãy chọn mô hình này khi nhóm của bạn tự quản lý máy chủ, lưu trữ, ingress và khôi phục. Nếu một bộ lập lịch đã quản lý các replica ứng dụng, hãy sử dụng các cơ chế vòng đời và kiểm tra sức khỏe của bộ lập lịch đó cho các workload ấy.

## Xem thêm {#see-also}

- [Danh sách kiểm tra triển khai](./index.md)
- [Vận hành project và stack](../omnitron/projects.md)
- [Sao lưu và khôi phục dữ liệu](../omnitron/cli.md#backups)
