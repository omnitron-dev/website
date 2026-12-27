---
sidebar_position: 2
id: "vi/community/security"
slug: "/vi/docs/community/security"
title: "Chính sách bảo mật"
description: "Cách báo cáo lỗ hổng bảo mật + các phiên bản được hỗ trợ + SLA công bố."
locale: "vi"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Chính sách bảo mật {#security-policy}

## Các phiên bản được hỗ trợ {#supported-versions}

| Phiên bản | Được hỗ trợ |
| --------- | :---------: |
| `0.x.x` (hiện tại) | ✓ |
| Các phiên bản phát triển trước `0.1.0` | ✗ |

Khi các bản phát hành ổn định bắt đầu, thời gian hỗ trợ sẽ như sau:

- **Phiên bản chính hiện tại** — vá lỗi bảo mật và sửa lỗi đầy đủ.
- **Phiên bản chính trước đó** — chỉ vá lỗi bảo mật trong 12 tháng sau khi
  phiên bản chính tiếp theo được phát hành.

## Báo cáo lỗ hổng bảo mật {#reporting-a-vulnerability}

**Không mở GitHub issue công khai** cho các báo cáo bảo mật.

Gửi báo cáo qua email tới: **security@omnitron.dev**

Vui lòng cung cấp:

1. Các gói (package) và phiên bản bị ảnh hưởng.
2. Mô tả rõ ràng về lỗ hổng.
3. Các bước tái hiện hoặc mã khai thác minh họa (proof-of-concept).
4. Đánh giá mức độ ảnh hưởng (lộ dữ liệu, RCE, DoS, v.v.).
5. Biện pháp giảm thiểu đề xuất, nếu biết.
6. Tên và đơn vị công tác của bạn (tùy chọn — để ghi nhận đóng góp).

Đối với tài liệu nhạy cảm, hãy sử dụng email ban đầu để sắp xếp kênh trao đổi riêng tư và xác minh khóa mã hóa của người nhận trước khi chia sẻ tệp đính kèm.

## Quy trình xử lý tiếp theo {#what-happens-next}

| Mốc thời gian | Hành động của chúng tôi |
| ------------- | ----------------------- |
| **24 giờ** | Xác nhận đã tiếp nhận báo cáo của bạn. |
| **72 giờ** | Phân loại ban đầu; đánh giá mức độ nghiêm trọng. |
| **7 ngày** | Xác nhận lỗ hổng → phát triển bản vá; cấp mã CVE nếu phù hợp. |
| **30 ngày** | Phát hành bản vá (sớm hơn đối với lỗ hổng nghiêm trọng / đang bị khai thác thực tế). |
| **+30 ngày** | Công bố công khai kèm ghi nhận đóng góp của bạn (nếu bạn muốn). |

Đối với các vấn đề đặc biệt nghiêm trọng (đang bị khai thác tích cực, ảnh hưởng
diện rộng), tiến trình này sẽ được rút ngắn — chúng tôi sẽ phối hợp với bạn
theo lộ trình khẩn cấp hơn.

## Phân loại mức độ nghiêm trọng {#severity-classification}

Chúng tôi sử dụng thang điểm cơ sở CVSS v3.1:

| Điểm số | Mức độ nghiêm trọng | Phản hồi |
| ------- | ------------------- | -------- |
| 9.0 – 10.0 | **Nghiêm trọng (Critical)** | Vá lỗi trong vòng 7 ngày; công bố có phối hợp |
| 7.0 – 8.9  | **Cao (High)** | Vá lỗi trong vòng 14 ngày |
| 4.0 – 6.9  | **Trung bình (Medium)** | Vá lỗi trong bản phát hành định kỳ tiếp theo (≤ 30 ngày) |
| 0.1 – 3.9  | **Thấp (Low)** | Vá lỗi trong bản phát hành định kỳ tiếp theo (≤ 60 ngày) |

## Công bố thông tin {#disclosure}

Khi bản vá được phát hành:

1. Chúng tôi đăng tải **khuyến cáo bảo mật (security advisory)** trên GitHub.
2. Ghi chú phát hành nêu rõ bản vá kèm mã tham chiếu CVE (nếu
   được cấp) và ghi nhận người báo cáo.
3. Người dùng được thông báo qua:
   - Bảng tin phát hành (release feed) trên trang tài liệu.
   - GitHub Security Advisories.
   - Khuyến cáo bảo mật của gói npm `@omnitron-dev/titan`.

## Phạm vi áp dụng {#scope}

Trong phạm vi: mọi gói npm thuộc `@omnitron-dev/*` được phát hành từ
kho lưu trữ [omni](https://github.com/omnitron-dev/omni).

Ngoài phạm vi:

- Trang tài liệu tại omnitron.dev (hãy báo cáo qua GitHub issues; không
  nhạy cảm về bảo mật).
- Các plugin bên thứ ba / mô-đun cộng đồng — hãy báo cáo cho người
  bảo trì của chúng.
- Các vấn đề trong gói phụ thuộc thượng nguồn — hãy báo cáo cho các dự án đó
  trước; chúng tôi sẽ phối hợp vá lỗi ở hạ nguồn.

## Các khu vực ưu tiên rà soát {#what-we-look-at-first}

Các khu vực có rủi ro cao nhất:

1. **Xác thực (Auth)** — xác minh JWT, xử lý phiên (session), gắn kết
   token (token binding), xoay vòng refresh token.
2. **RPC** — phân tích định dạng truyền tải (MessagePack), middleware,
   xác thực route.
3. **Cơ sở dữ liệu (Database)** — RLS, xây dựng truy vấn, ràng buộc tham số.
4. **Giám sát tiến trình** — RBAC của daemon Omnitron, lưu trữ
   bí mật (secret), cô lập tiến trình con.
5. **Cấp phát hạ tầng** — cấu hình container Docker,
   thực thi SSH trên máy chủ vật lý (bare-metal).

## Bảng vinh danh {#hall-of-fame}

Các nhà nghiên cứu đã công bố lỗ hổng một cách có trách nhiệm (và
đồng ý được nêu tên):

*Chưa có ai — nền tảng còn quá mới để lập danh sách. Hãy là người đầu tiên.*

## Hướng dẫn tăng cường bảo mật {#hardening-guidance}

Danh sách kiểm tra triển khai production cho từng mô-đun:
[Danh sách kiểm tra bảo mật](../titan/modules/security-checklist.mdx).

Tăng cường bảo mật phía vận hành:
[Xác thực & RBAC của Omnitron](../omnitron/auth-rbac.md) và
[Các thực hành tốt nhất](../omnitron/best-practices.md).

## Các khuyến cáo trước đây {#past-advisories}

Tham khảo [các khuyến cáo bảo mật của dự án](https://github.com/omnitron-dev/omni/security/advisories) để xem các báo cáo đã công bố và những phiên bản bị ảnh hưởng.

## Liên hệ {#contact}

- **Báo cáo lỗ hổng**: security@omnitron.dev (tùy chọn PGP)
- **Câu hỏi chung về bảo mật**: thảo luận trên GitHub Discussions

Cảm ơn bạn đã góp phần giữ cho nền tảng luôn an toàn.
