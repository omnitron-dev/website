---
id: "vi/titan/modules/shared-session"
slug: "/vi/docs/titan/modules/shared-session"
title: "Xác thực phiên dùng chung"
description: "Thẩm quyền phiên trực tiếp, thu hồi phiên và cấp quyền nhất quán giữa các backend."
locale: "vi"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Xác thực phiên dùng chung {#shared-session-authentication}

`createSharedSessionAuthManager` xác thực JWT thông qua `IJWTService` và gắn thông tin xác thực của người dùng với một phiên đang hoạt động. Ứng dụng chịu trách nhiệm về đăng nhập, lưu trữ bền vững, tập hợp vai trò và tạo phiên. Titan chịu trách nhiệm xác thực các claim và thực thi ở tầng truyền tải. [Access](../../auth/access-policy.md) cung cấp các quy tắc chính sách thuần túy.

## Thẩm quyền chuẩn {#canonical-authority}

Sử dụng chế độ này khi yêu cầu tiếp theo phải phản ánh các thay đổi đã được commit đối với phiên, tài khoản hoặc quyền của vai trò. Hãy trả về phiên và các quyền được cấp từ cùng một bản chụp nhất quán; không tái tạo thẩm quyền từ mảng quyền được lưu đệm trong JWT.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` trả về `undefined` đối với chủ thể không tồn tại hoặc đã bị thu hồi, hoặc trả về một bản ghi gồm `userId`, `expiresAt`, `isRevoked`, `roles` và `permissions`. Bản ghi này có thể bao gồm `activeRefreshTokenId`. Việc đình chỉ tài khoản, bằng chứng MFA và các điều kiện vai trò đều thuộc về bước tra cứu do ứng dụng sở hữu này. Preset sẽ xác thực phản hồi và từ chối nếu có sự không khớp giữa chủ thể và chủ sở hữu. Các vai trò và quyền hiện tại sẽ thay thế cho các claim JWT tương ứng.

Lỗi cơ sở dữ liệu hoặc RPC sẽ trả về 503; lỗi này không bao giờ trở thành một yêu cầu đã xác thực hoặc một khẳng định sai rằng người dùng đã đăng xuất. Các phiên bị thiếu, hết hạn hoặc đã thu hồi sẽ bị từ chối với mã 401. Không ghi token và dữ liệu ký số vào log.

## Các backend phối hợp {#cooperating-backends}

`SessionAuthorityService` từ
`@omnitron-dev/titan-auth/preset/session-authority` điều chỉnh bước tra cứu sang Netron:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` yêu cầu **cả**
`service_role` và `sessions.resolve`. Phương thức này trả về một bản chụp thẩm quyền tối thiểu, không kèm thông tin xác thực bearer. Bên tiêu thụ cung cấp một callback `sessionAuthority` để gọi dịch vụ này thông qua Netron client đã xác thực của mình. Hãy cấu hình thời hạn có giới hạn và giải phóng client đó cùng với vòng đời ứng dụng. Không quay về sử dụng các quyền đã cũ khi dịch vụ sở hữu không khả dụng.

Hãy triển khai endpoint sở hữu trước các bên tiêu thụ. Để đảm bảo tính sẵn sàng cao, hãy cung cấp các instance sở hữu dự phòng và chính sách chuyển đổi dự phòng cơ sở dữ liệu phù hợp. Thao tác tra cứu này chỉ đọc; số lần thử lại phải được giới hạn. Giao ước này giúp tránh việc phải nhân bản lược đồ tài khoản hoặc công cụ phân quyền ở mọi backend.

## Chế độ tương thích sổ đăng ký {#registry-compatibility-mode}

Ngoài ra, có thể cung cấp `sessionRedis` với `get(key)` và tùy chọn
`sessionLookup(sessionId)` để xử lý khi không tìm thấy trong sổ đăng ký hoặc khi sổ đăng ký gặp sự cố. Bước tra cứu trả về
`userId`, `expiresAt`, `isRevoked` và tùy chọn `activeRefreshTokenId`.
Khi tìm thấy trong sổ đăng ký đang hoạt động bình thường, cơ chế dự phòng sẽ không được gọi tới.

Preset **không bao giờ ghi vào Redis**. Một thao tác ghi cache vô điều kiện sau khi tra cứu có thể làm hồi sinh một phiên vừa bị thu hồi đồng thời. Chỉ khôi phục các mục thông qua một adapter được tuần tự hóa cùng với thao tác thu hồi. Độ mới của chế độ sổ đăng ký chỉ ngang bằng giao thức cập nhật đó; hãy dùng chế độ chuẩn để thực thi tức thì theo trạng thái đã commit.

## Thông tin xác thực và thời hạn {#credentials-and-expiry}

Token của người dùng yêu cầu các claim `sub` và `sid` là chuỗi có độ dài giới hạn và một giá trị `exp` nguyên hữu hạn, chưa hết hạn. Một phiên người dùng khai báo `service_role` sẽ bị từ chối. Token dịch vụ bỏ qua `sid` và phải được cấp phát thông qua luồng thông tin xác thực dịch vụ được kiểm soát riêng. Cơ chế kế thừa vai trò không thể nâng cấp một người dùng lên cấp độ đó.

Netron xác thực lại các peer bền vững dùng token trước các lời gọi, thao tác truy cập thuộc tính và các tác vụ lõi. Ngữ cảnh đã được kiểm tra sẽ được gắn với lần gọi đó, bao gồm cả các getter và setter thuộc tính. Thời hạn hết hạn của token giới hạn vòng đời các mục trong bộ nhớ đệm xác thực. Một lần gọi đã được chấp nhận vẫn giữ nguyên bản chụp của nó; các thao tác ghi nhạy cảm cũng nên thực thi kiểm tra quyền sở hữu và thẩm quyền hiện tại bên dưới các khóa của giao dịch.

| Tùy chọn | Ý nghĩa |
| --- | --- |
| `expectedIssuer` | Mặc định là `omnitron`; `null` tắt tường minh việc kiểm tra bên phát hành |
| `sessionAuthority` | Lấy phiên trực tiếp và các quyền được cấp ở mỗi lần xác thực; bỏ qua chế độ sổ đăng ký |
| `sessionKeyPrefix` | Không gian tên của sổ đăng ký; mặc định là `omni:session:` |
| `cacheTtl` | Đã lỗi thời; preset này không bao giờ lưu đệm kết quả xác thực |
| `cnfHmacSecret` | Kiểm tra xác nhận của access token đối chiếu với ID của refresh token đang hoạt động |
| `roleExpander` | Hệ thống phân cấp vai trò tùy chọn của ứng dụng |

Việc xác minh chữ ký có thể được `IJWTService` lưu đệm; thẩm quyền trực tiếp là một quyết định tách biệt. Khi `cnf.fp` có mặt ở chế độ chuẩn kèm theo secret đã cấu hình, việc thiếu hoặc thay đổi ID của refresh token đang hoạt động sẽ khiến thông tin xác thực bị từ chối. Các giá trị sổ đăng ký cũ không có ID của refresh token không thể cung cấp đảm bảo đó. Bên phát hành và bên xác minh phải thống nhất về secret ràng buộc và giao thức xoay vòng khóa.

## Điều kiện phiên {#session-conditions}

`evaluateSessionPolicy` từ `@omnitron-dev/access/session-policy` cung cấp bộ đánh giá thuần túy cho `requireMfa`, `maxSessionDuration` tuyệt đối tính theo phút và `timeWindows` với múi giờ IANA. Hãy cung cấp thời điểm tạo phiên ban đầu và bằng chứng đã lưu trữ về việc hoàn tất MFA. Chỉ đăng ký MFA thôi là chưa đủ. Cần đánh giá trên mọi yêu cầu được bảo vệ và mọi lần gia hạn; việc gia hạn token không được đặt lại tuổi của phiên. Các điều kiện không xác định hoặc sai định dạng sẽ mặc định từ chối.

Xem [cấu hình JWT](./auth.mdx), [xác thực RPC](../netron/authentication.md)
và [cấp phát token](../../auth/token-issuance.md) để biết thêm về vòng đời liên quan.
