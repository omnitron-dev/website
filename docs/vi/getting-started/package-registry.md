---
sidebar_position: 0
id: "vi/getting-started/package-registry"
slug: "/vi/docs/getting-started/package-registry"
title: "Kho lưu trữ gói"
description: "Cài đặt các gói đã phát hành mà không cần token, kiểm tra nguồn gói và xử lý các lỗi định tuyến hoặc tính toàn vẹn."
locale: "vi"
canonicalId: "getting-started/package-registry"
canonicalSha256: "207734cf1ed549dc"
---

# Kết nối với registry Omnitron {#connect-to-the-omnitron-registry}

**Bạn có thể cài đặt các gói mà không cần đăng nhập.** Sử dụng `https://registry.omnitron.dev/` cho Omnitron, Xec, Kysera và các dependency bên thứ ba của chúng. Chỉ người phát hành gói mới cần quyền truy cập đặc biệt.

| Nhu cầu của bạn | Bắt đầu từ đâu |
| --- | --- |
| Xác minh gói đầu tiên | [Đọc phiên bản đã phát hành](#access) |
| Cấu hình một ứng dụng | [Thiết lập registry cho dự án](#project) |
| Build trong CI | [Sử dụng lockfile cố định](#ci) |
| Phát hành bản phát hành nền tảng | [Quy trình phát hành](../community/contributing.md#release-process) |

## 1. Kiểm tra quyền truy cập gói {#access}

Trước khi thay đổi bất kỳ cấu hình dự án nào, hãy kiểm tra chính xác bản phát hành Titan được dùng trong [hướng dẫn nhanh](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.40 version --registry=https://registry.omnitron.dev/
```

Kết quả kỳ vọng là `0.4.40`. Lệnh này kiểm tra metadata đã phát hành của một gói cụ thể. Chỉ kiểm tra đường dẫn gốc của registry hoặc lệnh ping thì không thể xác nhận phiên bản đó có sẵn hay không.

## 2. Thiết lập registry cho dự án {#project}

Registry này lưu trữ các gói `@omnitron-dev`, `@xec-sh` và `@kysera`, đồng thời làm proxy cho các dependency bên thứ ba. Hãy thiết lập cả tuyến mặc định lẫn tuyến theo từng scope để gom các lượt tải về cùng một nguồn.

### npm {#npm}

Thêm các mục sau vào tệp `.npmrc` của dự án. npm sẽ bỏ qua tệp cấu hình dự án khi cài đặt toàn cục, vì vậy hãy truyền tham số `--registry=https://registry.omnitron.dev/` khi cài đặt CLI toàn cục.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Gộp ánh xạ này vào tệp `pnpm-workspace.yaml` ở thư mục gốc của workspace. Giữ nguyên các gói workspace hiện có và các thiết lập khác. Mục `@` thiết lập registry mặc định. Các mục còn lại định tuyến tường minh ba scope thuộc quyền sở hữu.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Kiểm tra tuyến kết nối từ workspace trước khi cài đặt. URL của tarball phải bắt đầu bằng `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Cài đặt và xác minh {#verify}

Với một dự án mới, hãy làm theo [hướng dẫn nhanh](./quickstart.md). Với một bản checkout hiện có, hãy sử dụng trình quản lý gói đã ghim và lockfile của nó. Với `pnpm-lock.yaml`, chạy `pnpm install --frozen-lockfile`. Với `package-lock.json`, chạy `npm ci`.

Một commit mã nguồn, một gói đã phát hành và một daemon đang chạy có thể có các phiên bản khác nhau. Hãy đối chiếu gói đã cài đặt với tag trên registry trước khi chẩn đoán sự cố nâng cấp.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Đối với một bản phát hành cụ thể, hãy so sánh giá trị `dist.integrity` của nó với lockfile và mã băm SHA-512 của [tệp lưu trữ đã tải về](../omnitron/releases.md#promoting-a-dependency-from-npm). Đối với một node đang chạy, hãy [kiểm tra từng vai trò](../omnitron/cli.md#check-a-running-node).

## Đọc gói trong CI {#ci}

Commit cấu hình định tuyến registry, phiên bản trình quản lý gói đã ghim và lockfile. Cài đặt bằng đúng lệnh cố định lockfile mà bạn chạy ở máy cục bộ. Tuyệt đối không để thông tin xác thực phát hành lọt vào các build job, cache và log.

[Quy trình build trang web](../lumen/this-site.md) kiểm tra tệp lưu trữ của trình quản lý gói đối chiếu với lockfile của nó trước khi cài đặt. Việc phát hành sử dụng một [quy trình phát hành](../community/contributing.md#release-process) riêng biệt.

## Chẩn đoán sự cố cài đặt {#troubleshooting}

| Triệu chứng | Bước kiểm tra tiếp theo |
| --- | --- |
| Lỗi `401` hoặc `E401` khi cài đặt | Kiểm tra URL đang có hiệu lực và mọi thông tin xác thực registry cũ còn sót lại trong cấu hình người dùng của bạn. Lặp lại [bước kiểm tra gói](#access) từ một môi trường sạch. |
| `403` | Kiểm tra scope và thao tác thực hiện. Quyền đọc công khai không cấp quyền phát hành. |
| `404` | Kiểm tra chính xác tên gói và phiên bản bằng `npm view`. Xác nhận rằng bản phát hành đã được công bố. |
| Yêu cầu gửi tới một registry cũ | Kiểm tra ánh xạ workspace, các biến môi trường ghi đè và các URL tệp lưu trữ tường minh trong lockfile. Xác thực digest của tệp lưu trữ trước khi thay đổi một URL đã khóa. |
| pnpm báo gói quá mới | Một tệp lưu trữ được nhập vào có thể có dấu thời gian phát hành gần đây. Hãy chờ hết khoảng thời gian quy định, hoặc yêu cầu ngoại lệ tạm thời cho đúng phiên bản đó sau khi xác minh SHA-512. Vẫn giữ chính sách workspace ở trạng thái bật. |
| Không khớp tính toàn vẹn | Dừng lại. Đối chiếu chính xác phiên bản, phản hồi từ registry, lockfile và biên nhận phát hành trước khi thử lại. |

Registry này không có endpoint kiểm tra bảo mật. [Quy trình build trang web](../lumen/this-site.md) kiểm tra riêng các phiên bản đã khóa. Việc truy cập gói và kiểm tra khuyến cáo bảo mật có thể thất bại độc lập với nhau.
