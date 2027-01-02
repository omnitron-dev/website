---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Biên dịch từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên stack và giữ lại đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc biên dịch artifact khỏi việc triển khai nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để biên dịch các ứng dụng của mình. Quá trình biên dịch chạy trong các bản sao (clone) sạch và lưu trữ các cổng kiểm tra (gate), artifact cùng manifest của bản phát hành.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cấp cho build runner một tài khoản đọc (reader) riêng. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác vào pnpm catalog và registry lockfile tương ứng. Khi có bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ cho repository tiêu thụ (consumer). Hãy commit hook đó cùng lockfile đã cập nhật. Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace tiêu thụ:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này biên dịch các gói đã chọn và xác minh quá trình phân giải vật lý của chúng trên toàn bộ các workspace importer. Một hồ sơ riêng dưới `.omnitron/dev-sdk` cung cấp các phần ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Giữ lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ biên dịch thành công, rồi làm mới các ứng dụng đang trực tuyến bị ảnh hưởng có chính sách theo dõi (watch policy) được bật trong stack cục bộ được chỉ định. Frontend Vite có thể phục vụ các module đã biên dịch của những gói đã chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng hồ sơ. Tiếp tục lại bằng `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên, nhưng trình theo dõi (watcher) là một tiến trình tiền cảnh (foreground): nó sẽ dừng khi lệnh đó thoát.

Việc thay đổi lựa chọn trước hết sẽ giữ lại bản cài đặt dependency và các kết quả biên dịch hiện tại trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK trước đó mà không cần biên dịch lại hay phân giải lại dependency. Đặt cache trên một phân vùng phát triển có đủ dung lượng cho số byte giữ lại được báo cáo. Một lần biên dịch lại đơn lẻ tường minh hoặc khởi động đã qua xét duyệt cũng giữ lại một bản sao khôi phục khi lựa chọn đã được kích hoạt sẵn. Kết quả khớp Turbo cache vẫn có thể thay thế các tệp trong thư mục đầu ra.

Đối với các cây `node_modules` từ `8 MiB` trở lên, snapshot khôi phục dev và registry sử dụng **định dạng ảnh khôi phục SDK 1** — hai tệp riêng tư (`data` dưới dạng luồng tuần tự và `index` ghi lại mã băm SHA-256 theo từng trang, mã băm tệp, quyền truy cập (mode), dấu thời gian, thư mục và symlink). Việc khôi phục các snapshot định dạng 1 đòi hỏi một CLI hỗ trợ định dạng ảnh 1 (các snapshot thư mục cũ hơn vẫn đọc được). `omnitron sdk dev --prepared` đọc đồng thời bản cài đặt trực tiếp và ảnh khôi phục, `preflightRuntimeRegistrySdks` kiểm tra trạng thái Git ngay từ đầu, xác minh đồng thời tối đa ba gốc SDK độc lập (`REGISTRY_PROJECT_CONCURRENCY = 3`) kèm kiểm tra lại liên kết đăng ký chéo giữa các peer mỗi khi hoàn tất và trước mỗi slot mới, chia sẻ bằng chứng lưu trữ đã phân tích mang tính tất định (`archiveScope`) giữa các trình đọc, và cho phép các lượt duyệt thư mục dài tự động mượn các luồng worker nhàn rỗi tại ranh giới lượt chạy (còn lại `>= 128` mục) khi các lượt kiểm tra ngắn hơn kết thúc.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK đều nêu tên pha tiếp theo và hiển thị thời lượng của pha vừa hoàn thành cùng tổng thời gian đã trôi qua. Pha kiểm kê (inventory) đo lường các tệp đã chọn. Pha giữ lại (retention) sao chép chúng và kiểm tra các bản sao. Pha xác minh (verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm cả các dependency và các đầu ra được tạo sinh.

Các tác vụ đọc tệp, kiểm tra đầu vào, băm biên nhận (receipt hashing), xác minh lưu trữ và sao chép độc lập chạy với mức độ đồng thời có giới hạn (sao chép song song các cây đồng cấp qua các làn dùng chung, băm trên luồng worker có thể hủy đối với các cây đáng kể, và ngân sách bộ mô tả tệp dùng chung trong quá trình xác minh kho lưu trữ framework đã cài đặt). Các dòng tiến trình báo cáo số tệp thông thường đã hoàn tất, liên kết tượng trưng (symbolic link) và MiB logic tối đa 2 giây một lần trong suốt pha `retain` và một lần tại pha `verify` (tính theo byte logic bao gồm cả các ứng viên cache bị loại bỏ và tệp được clone, không phải dung lượng đĩa vật lý). Bằng chứng ghi lại nội dung, quyền truy cập và liên kết tượng trưng theo thứ tự tất định. Nếu sao chép thất bại, tất cả các trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục staging riêng tư bị xóa. Quá trình khôi phục sẽ từ chối các chỉnh sửa từ bên ngoài hoặc một thao tác ghi bị gián đoạn không thể xác định được quyền sở hữu. Hãy dừng các tiến trình tiêu thụ mã nguồn trước khi khôi phục; hết thời gian chờ (timeout) không phải là bằng chứng cho thấy trình ghi cũ đã dừng.

Đối với một stack working-tree đã dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó đã giữ lại hạ tầng. Lấy một bản xét duyệt khởi động mới trên trạng thái đã dừng đó, sau đó cung cấp mã băm (digest) của nó cho trình theo dõi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Trình theo dõi biên dịch SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ ứng dụng đầu tiên được xác nhận sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR (`watch: false`) được báo cáo riêng. Thêm `--no-watch` để thực hiện một lần khởi động đơn lẻ đã qua xét duyệt.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh.
Thêm `--explain` để chạy chẩn đoán ngoại tuyến nhằm so sánh siêu dữ liệu registry cục bộ, bản sửa đổi/cây checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (nhận diện các biên nhận macOS cũ hơn là `device-changed-without-uuid` — các biên nhận macOS mới ràng buộc UUID phân vùng APFS + inode để các lần gắn lại phân vùng vẫn có thể xác minh được, và `verifyPreparedRegistryInputs` hỗ trợ di chuyển khỏi các biên nhận theo số thiết bị cũ hơn) mà không cần liên hệ với chủ sở hữu thực thi (`admission: "not-checked"`).
Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ hiện tại của chủ sở hữu, bao gồm chuỗi các bản cập nhật runtime `local-sync` đã được chấp nhận và xác minh thông qua đường cơ sở `registrySdk` chỉ đọc được ghi lại trong quá trình chuẩn bị runtime cục bộ đã qua xét duyệt (vốn phân giải ranh giới `registeredPath` được liên kết tới `root` vật lý của nó và không bao giờ làm thay đổi các biên nhận cài đặt hoặc cấp phép lựa chọn/khôi phục SDK).
Để xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn trong `staticCheckoutFiles` đã khai báo) trên một SDK registry đã được chấp nhận và không đổi mà không chạm tới các stack khác, hãy chạy `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (hoặc `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Các bản sửa đổi repository tiêu thụ trong `sdk reattest` và các chuyển đổi SDK chấp nhận ID đối tượng Git viết thường đầy đủ ở dạng **SHA-1 (40 ký tự hex)** hoặc **SHA-256 (64 ký tự hex)** khớp với `--show-object-format=storage` — mã băm rút gọn và tag đều bị từ chối, cả hai bản checkout trong một chuyển đổi hoặc xét duyệt tĩnh phải dùng cùng một định dạng đối tượng tiêu thụ, còn các bản sửa đổi framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) vẫn giữ nguyên SHA-1 40 ký tự.
Khi kiểm tra các dự án cục bộ đồng cấp có ghim phiên bản pnpm khác trong quá trình `sdk registry --prepare/--check/--review`, hãy đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp thực thi pnpm. Trong một chuyển đổi registry theo phạm vi **lần đầu** (`omnitron sdk registry --previous-registry-artifacts --stack <name>` với `--prepare` hoặc `--prepared --start-stopped` và chưa có biên nhận khởi chạy SDK trước đó), trình lập kế hoạch có thể giữ lại một bản vá `@omnitron-dev/prism@<semver>` chính xác đã được commit dưới `patches/<name>.patch` (Git blob thông thường `<= 1 MiB`, được tham chiếu bởi `pnpm-workspace.yaml` và ghim bằng SHA-256 trong lockfile) để phục vụ rollback sau khi xác minh nghiêm ngặt trong bộ nhớ các thay thế văn bản LF chính xác trên tối đa 16 tệp `dist/**/*.js` / `dist/**/*.d.ts` (tổng `<= 8 MiB`); bản vá đã xác minh xuất hiện dưới `plan.before.rollbackPatch` (được bao phủ bởi digest xét duyệt), trong khi bản phát hành ứng viên phải chuyển sang một phiên bản `@omnitron-dev/prism` và commit framework khác với **không có** bản vá `@omnitron-dev/*` nào. Xem [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md).
Sau khi dừng các ứng dụng đang sử dụng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Hình thức phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các gói npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với registry lockfile đã đóng băng. |
| Các gói lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của gói lưu trữ, mã băm lockfile, tệp gói đã cài đặt và các dependency bắc cầu của framework đều khớp. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản biên dịch phát hành. Đối với bản phát hành vendored, hãy cung cấp bản sửa đổi framework đầy đủ bằng `--omni-commit` cùng repository nguồn để tái lập. Trình biên dịch kiểm tra các gói lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Biên dịch lại một artifact {#rebuilding-an-artifact}

Một bản biên dịch có mục tiêu phân giải cùng các tên stack như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra trùng tên. Việc chọn artifact, chương trình di trú cơ sở dữ liệu và tài nguyên tĩnh của gateway đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình biên dịch.

Đăng ký thư mục chứa cấu hình ecosystem. Trình biên dịch sao chép (clone) toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất ngược lên tới thư mục gốc của repository. Thư mục chứa lockfile đó chịu trách nhiệm cài đặt dependency, biên dịch workspace và các cổng kiểm tra. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` là một runtime dependency của mọi ứng dụng bootstrap. Trong quá trình đóng gói, trình biên dịch phân giải điểm vào công khai (public entry point) của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ không vượt qua bước kiểm tra này trước khi gói lưu trữ được ghi ra.

Biên dịch từ các commit dự án và framework sạch cùng các lockfile đã được commit và trình quản lý gói đã ghim của chúng. Các commit dự án xuyên suốt quá trình biên dịch, phân giải workspace, xem trước kiểm thử (`previewTests`), kiểm tra artifact, đánh giá khôi phục (`probeCommit`), bố trí từ xa và các hộp thoại Console đều chấp nhận Git OID viết thường đầy đủ ở dạng **SHA-1 (40 ký tự hex)** hoặc **SHA-256 (64 ký tự hex)** (`isGitOid` được xuất từ `@omnitron-dev/omnitron/release-reading`), được thực thi với `--no-replace-objects`, so khớp commit chính xác (nhờ đó một SHA-1 40 ký tự hex không thể khớp tiền tố với một commit SHA-256 64 ký tự hex), và khớp định dạng đối tượng giữa `projectCommit` và `testBase`; các commit framework vẫn giữ nguyên SHA-1 40 ký tự. Dấu thời gian biên dịch trong một gói framework sạch là thời điểm commit; bản ghi phát hành ghi lại thời điểm quá trình biên dịch thực sự chạy. Một bản xuất mã nguồn không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` tính bằng giây Unix nguyên cho dấu thời gian biên dịch. CI so sánh mã SHA-256 của hai gói lưu trữ được biên dịch và đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Mã băm gói lưu trữ giống nhau xác định các byte được bàn giao giống nhau. Tự chúng không xác định một tiến trình đang chạy, hay chứng minh rằng các native dependency được biên dịch cho macOS sẽ chạy được trên Linux. Hãy dùng biên nhận khởi chạy và runtime tại máy đích khi kiểm tra một stack.

### Chọn vùng lưu trữ bản dựng {#choose-build-storage}

Trình dựng gốc (native builder), danh mục phát hành, quy trình kiểm tra artifact và dọn dẹp đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không thiết lập, các bản phát hành được lưu trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy thiết lập biến này trong môi trường của cả controller và CLI để đặt các bản checkout mã nguồn, các phụ thuộc dựng đã cài đặt, nhật ký và artifact trên một ổ đĩa chuyên dụng.

Trước tiên, hãy tạo các thư mục trên một ổ đĩa dựng đã được gắn kết (mounted). Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Nếu ổ đĩa không khả dụng, thao tác sẽ thất bại; Omnitron không tự tạo đường dẫn gắn kết thay thế hoặc dự phòng về ổ đĩa hệ thống. Đầu ra dựng tạm thời sử dụng một thư mục riêng biệt duy nhất dưới thư mục gốc tạm thời của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng đó; khi hoàn tất bình thường, thất bại hoặc bị hủy, thư mục này sẽ bị xóa. Việc chấm dứt đột ngột tiến trình dựng có thể để lại dữ liệu tạm. Hãy giữ đường dẫn thư mục gốc tạm thời ngắn gọn khi các bài kiểm thử tạo Unix socket. Cờ `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm thời.

Việc lựa chọn vùng lưu trữ thuộc về máy chủ (host). Các ghi đè môi trường theo từng bản dựng không thể thay đổi các đường dẫn này. Việc thay đổi thư mục không di chuyển danh mục hiện có: hãy bảo toàn các artifact và bản đăng ký của danh mục đó, đồng thời phối hợp mọi thao tác di dời với các bản dựng và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quy trình kích hoạt bình thường đã được rà soát.

### Thẩm định bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các phụ thuộc trong mỗi bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm đã được dự án ghim sẵn. Giữ nguyên `verifyDepsBeforeRun: error`. Một liên kết tượng trưng (symlink) trỏ tới toàn bộ `node_modules` của bản checkout khác cũng sẽ tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng tệp khóa (lockfile) khớp nhau không biến nó thành bản cài đặt của bản checkout hiện tại. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, hãy chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` khi cài đặt nếu kho lưu trữ đã chứa đầy đủ mọi gói cần thiết. Một gói bị thiếu sẽ khiến điều kiện tiên quyết không đạt. Giữ nguyên tệp khóa, các bước kiểm tra tính toàn vẹn của gói lưu trữ (archive) và các script dựng được cho phép. Chạy trực tiếp tệp thực thi kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh được rằng điểm vào trình quản lý gói thông thường đã vượt qua. Các phụ thuộc gốc (native dependencies) phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra bản sao làm việc chỉ bao phủ những tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự kiến và sử dụng trình dựng hiện có. Nó sẽ tạo các bản sao (clone) mới tinh, cài đặt từ tệp khóa đóng băng (frozen lockfile) và ghi lại các cổng kiểm tra (gate) cũng như artifact đã khai báo. Đối với các gói lưu trữ framework được nhúng sẵn (vendored framework archives), hãy cung cấp bản sửa đổi mã nguồn đầy đủ của chúng cùng với một kho lưu trữ cục bộ chứa bản sửa đổi đó; trình dựng sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã/khai báo phụ trợ, với việc đọc bộ nhớ đệm Turbo bị vô hiệu hóa. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi gói lưu trữ đã được commit trước khi quá trình cài đặt ứng dụng hoặc các gate chạy. Kho lưu trữ Git cục bộ là một nguồn được hỗ trợ và không yêu cầu phải push.

Các bản dựng gói SDK hiện tại phân giải trình biên dịch từ tệp khóa của workspace. Đối với một SDK cũ hơn, hãy giữ các công cụ dựng mà bản sửa đổi đó yêu cầu trong biến `PATH` của trình dựng cô lập. Nếu các script dựng của nó gọi `npx`, hãy đưa cả npm CLI đi kèm với bản phân phối Node.js đã ghim vào. Hãy chạy bản dựng đã khai báo của gói trong cùng một image, với cùng biến `PATH` và chính sách mạng, trước khi thẩm định toàn bộ bản phát hành. Biên nhận (receipt) của bản dựng đầy đủ sẽ xác định danh tính các artifact kết quả.

Một thư mục controller cô lập giúp tách biệt các bản đăng ký và đầu ra thẩm định khỏi sổ đăng ký (registry) của controller đang chạy. Hãy tạo một thư mục mới cho lần thử này, giữ daemon của nó ở trạng thái dừng và dùng cùng một thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong tệp `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có của nó (tệp này phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng cả hai. Tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ tên các `omnitron.release.gates` đã khai báo tới các giới hạn thời gian tính theo số phút nguyên (`1..1440`, mặc định `120` phút, được ghi lại trong từng `GateOutcome.timeoutMs`). Trình dựng xác minh tên gate trong `package.json`, thời gian chờ (timeout), các đầu vào Git của `omnitronEsbuildRecovery` và phần thân script — cũng như sự tồn tại/loại tệp của `scripts/gates.mjs` — đối chiếu với commit Git đã ghim sau khi cài đặt và trước **mỗi** gate script để các lifecycle hook không thể thay đổi chính sách gate sau khi checkout. Nếu không có cả hai, manifest sẽ ghi nhận `not-run`; việc có một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` chỉ cô lập trạng thái của controller, chứ không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thành phần đó cho các bước kiểm tra của dự án.

### Duy trì ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra sẽ bảo toàn đồ thị phụ thuộc production được cài đặt từ tệp lockfile cố định của nó. Việc tái sử dụng bản dựng băm các quy tắc ghi đè pnpm hiệu lực, thứ tự của chúng và nội dung các tệp lưu trữ ghi đè cục bộ. Do đó, các tệp có phiên bản cụ thể, bí danh, bộ chọn theo gói cha và các mục gỡ bỏ phụ thuộc đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của tệp lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại đường dẫn tạm thời khác thì không. Các tệp lưu trữ ghi đè cục bộ phải nằm trong không gian làm việc đã chọn và giữ nguyên các byte đã xác minh.

Gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng ghi đè được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm nhắm tới phần tử con trực tiếp, trong khi ghi đè lồng nhau của npm còn ảnh hưởng đến các phần tử hậu duệ sâu hơn. Omnitron từ chối chuyển đổi không được hỗ trợ thay vì mở rộng phạm vi ảnh hưởng của nó. Các tệp lưu trữ cục bộ có phiên bản cụ thể cũng yêu cầu đường dẫn phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt được xác minh cho đích đã chọn. Nó không nới lỏng các bước kiểm tra mã nguồn, tệp lockfile, tệp lưu trữ hay tiếp nhận lúc chạy. Xem [ngữ nghĩa ghi đè của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa ghi đè gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) gốc.

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các bản kê được xuất. Hãy sử dụng trình trợ giúp thông tin xác thực Git hoặc SSH agent để xác thực. Các bản dựng phát hành từ chối URL từ xa chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc đoạn phân mảnh trước khi sao chép hoặc ghi lại các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một bản kê hiện có không an toàn hoặc sai định dạng sẽ được báo cáo là **invalid manifest**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn thành. Danh mục giữ lại siêu dữ liệu thô của nó, bao gồm cả các bản kê của nhà sản xuất được nhúng bên trong. Quá trình tiếp nhận kiểm tra các danh tính tương tự mà không làm thay đổi các byte đã ghim. Hãy khôi phục bản kê gốc đã xác minh hoặc tạo một bản phát hành mới với kho từ xa không chứa thông tin xác thực; việc chỉnh sửa bản kê đã chọn sẽ làm mất hiệu lực giá trị băm của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Nhóm dự án có thể gửi một tác vụ dựng qua bộ điều khiển từ CLI hoặc **Releases → Build** trong Console. Cả hai đều gửi tới cùng một dịch vụ Netron. ID tác vụ trả về dùng để nhận diện công việc trên các client. Việc đóng client vẫn giữ tác vụ dưới sự giám sát của bộ điều khiển.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, khe dựng và khả năng hỗ trợ xuất bản. Hộp thoại dựng của Console đọc cùng các năng lực này và tôn trọng các bộ điều khiển cũ chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Theo mặc định, bộ điều khiển khởi chạy tối đa hai bản dựng, hoặc một bản dựng trên máy dựng đơn CPU. Đặt `releaseBuildConcurrency` trong cấu hình thực thể để phù hợp với dung lượng CPU, bộ nhớ, ổ đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Việc hủy một tác vụ đang chờ sẽ gỡ bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang chờ và đang chạy xuất hiện trong chế độ xem **Releases** của dự án. Không gian làm việc toàn cục hiển thị các tác vụ đang hoạt động trên khắp các dự án. Người vận hành có thể hủy một tác vụ. Người xem có thể kiểm tra tiến trình của nó. Các ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi bộ điều khiển khởi động lại, một bản kê cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn thành được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại.

#### Triển khai một bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Hãy dựng trên một máy khớp với đích thực thi, bao gồm tệp thực thi Node, ABI và libc. Điểm vào tiền cảnh `release build` hỗ trợ các trình dựng CI độc lập không có bộ điều khiển đang hoạt động. Kho lưu trữ phát hành tương thích S3 dùng chung đã cấu hình sẽ chuyển các bản phát hành đạt chuẩn giữa trình dựng và bộ điều khiển. Chỉ mục được xuất bản sau khi tất cả các byte đã đến nơi. Các trình ghi hiện tại định địa chỉ từng tải trọng theo SHA-256 và cam kết chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời có các bản dựng khác nhau dưới cùng một ID không thể ghi đè tải trọng thắng cuộc. Các phép đo đồng thời của cùng một bản dựng sẽ được hợp nhất vào chỉ mục hiện tại. Trình đọc xác minh từng tải trọng và bản kê trước khi cài đặt bản phát hành.

Hãy nâng cấp các bộ điều khiển thực hiện xuất bản hoặc kéo từ kho lưu trữ dùng chung trước khi bật ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ ở định dạng 1. Việc cập nhật nội dung của nó hoặc thực hiện sửa chữa sẽ xuất bản một ảnh chụp định dạng 2 đã xác minh. Các ứng dụng đã cài đặt sẽ sử dụng lựa chọn cục bộ của chúng. Điểm cuối S3 phải hỗ trợ PUT có điều kiện và ETag mạnh.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi bộ điều khiển công bố một đích đã cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm tra đều đạt và các tạo phẩm được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm SHA-256 của chỉ mục. Nếu bộ điều khiển làm mất phản hồi, hãy kiểm tra tác vụ và dùng `release push <id>` để đối soát bản dựng đã hoàn tất. Một trình dựng độc lập vẫn có thể chạy bản dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã cấu hình.

**Releases → Deploy** và hộp thoại phát hành của ngăn xếp chấp nhận một lựa chọn từ danh mục hoặc một ID phát hành chính xác. Bước kiểm tra ban đầu ở chế độ chỉ đọc. **Fetch and verify** chuyển bản phát hành còn thiếu vào danh mục của bộ điều khiển và lặp lại bước tiếp nhận đích. Quá trình chuẩn bị cũng dàn dựng các tệp lưu trữ đã cài đặt cho một ngăn xếp cục bộ. Người vận hành trên các ngăn xếp khác nhau khi yêu cầu cùng một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Thư mục cục bộ chưa hoàn chỉnh được giữ nguyên để phục vụ điều tra. Lệnh tường minh `stack start --release` có thể tự tải từ kho lưu trữ đã cấu hình. Quá trình tiếp tục tự động sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về nút và ứng dụng cho dự án, ngăn xếp và bản phát hành đã chọn. Hộp thoại có thể mở ngăn xếp trong khi quá trình thực thi vẫn tiếp tục. Việc truyền tải hoàn tất hoặc nguồn cấp tiến trình không khả dụng không làm kết thúc quá trình khởi chạy. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và mức độ sẵn sàng của ứng dụng. Việc khôi phục sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho ngăn xếp khi một đợt di trú làm thay đổi dữ liệu lưu trữ lâu dài.

Các khe dựng và hợp đồng thuê triển khai bảo vệ các tài nguyên khác nhau. Trên các nút tách biệt, các dự án triển khai độc lập. Các bản triển khai bất biến chờ tối đa năm phút cho một trình ghi đã được nhận diện trên một nút dùng chung. Đặt `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo ngăn xếp. Giá trị không sẽ báo cáo tranh chấp ngay lập tức. `stack progress` và chế độ xem triển khai trong Console hiển thị nút đang bị chiếm dụng và ngăn xếp đang giữ nó. Các nút đã chiếm giữ khác được giải phóng trong khi chờ. Một bước kiểm tra tiếp nhận mới diễn ra trước thay đổi đầu tiên sau khi hết tranh chấp. Một lệnh từ xa chưa được giải quyết đòi hỏi phải kiểm tra. Tất cả các nút đích phải có thể kết nối được để nhận hợp đồng thuê của chúng cho một bản triển khai bất biến.

Thiết kế mặt phẳng điều khiển mô tả các ranh giới sở hữu và kịch bản lỗi cho các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc di trú {#inspect-migration-provenance}

Một tạo phẩm ứng dụng ghi lại gói Git sở hữu của nó trong `artifacts[].packageSource`. Ánh xạ `migrations` xác định các tệp di trú được theo dõi; `migrationPrograms` xác định các mô-đun đầu vào được khai báo tường minh, bao gồm các sổ đăng ký có tên tệp không chứa `migrations`.

Mỗi mục khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256, cộng với đường dẫn đã biên dịch và SHA-256 từ bao đóng đóng gói thực tế. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và các ghi đè ngăn xếp như khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của ngăn xếp đó. Khi không có ngăn xếp được chọn, nó kết hợp các ngăn xếp đã cấu hình và từ chối các liên kết xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã cam kết mà không thực thi mã ứng dụng hay mã di trú.

Nguồn gốc chương trình không chứng minh những bản di trú nào đã chạy trong cơ sở dữ liệu, cũng không kiểm kê mọi tệp mã nguồn được nhập. Một sổ đăng ký có thể thay đổi khi thêm bản di trú; dấu vân tay của nó tách biệt với ánh xạ tệp di trú bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh nội dung các bản di trú đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được nhập vẫn giữ các bản ghi của nhà sản xuất. Việc thiếu bản ghi trong một tạo phẩm cũ có nghĩa là **không xác định**, và một ánh xạ tệp di trú trống không chứng minh sự vắng mặt của các chương trình di trú.

### Kiểm tra tệp lưu trữ mà không cần chạy {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra ngoại tuyến các mô-đun đã biên dịch, tệp nhị phân gốc hoặc tài nguyên tĩnh:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Lấy `trustedManifestSha256` từ lựa chọn phát hành đã được rà soát, độc lập với kho lưu trữ được kiểm tra. Kết quả bao gồm tạo phẩm tiêu thụ, nhà sản xuất và đích ban đầu của nó, bao đóng đã xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng việc tải bản phát hành, giải nén có giới hạn và xác minh bao đóng đầy đủ. Nó chấp nhận một đích khác với máy kiểm tra và không bao giờ nhập mã ứng dụng, khởi chạy tiến trình sở hữu hay ghi nhận cài đặt. Các tệp được yêu cầu phải là thành phần vật lý thông thường. Việc băm được thực hiện theo luồng; `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể có tối đa 64 tệp được yêu cầu, ngoài điểm vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa khi thành công cũng như thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn bộ cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn so với bản kê đáng tin cậy, chứ không chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay mức độ an toàn của di trú. Một tệp lưu trữ cũ không có bản ghi khởi chạy đã biên dịch, bao đóng hoặc đích sẽ bị từ chối. Trình tải dùng chung xác minh tất cả các tệp lưu trữ trong bản phát hành đã chọn, vì vậy một tạo phẩm ngang hàng bị thiếu hoặc bị hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một bản lưu trữ ứng dụng đã kiểm tra chứa mã đã biên dịch, các gói phụ thuộc production, các gói tùy chọn đã cài đặt và các peer dependency đã phân giải. Hãy dựng nó với đúng hệ điều hành, kiến trúc, tệp nhị phân Node và libc mục tiêu. Lệnh `omnitron release show <release>` và mục **Releases → Built with** hiển thị thông tin mục tiêu này. Các manifest cũ hơn sẽ hiển thị *Target not recorded*. Đầu ra JSON cũng bao gồm giá trị băm (digest) của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ chuyển đổi bootstrap của chính mình. Quá trình cài đặt cục bộ và từ xa bảo toàn cùng một đồ thị phụ thuộc đã lưu trữ: byte của các gói, các gói peer, các gói phụ thuộc tùy chọn và danh tính module đều giữ nguyên đúng như những gì bản dựng đã chấp nhận. Một owner được cập nhật độc lập sẽ cung cấp cơ chế giám sát tiến trình và đúng tệp thực thi Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của owner là hai danh tính riêng biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng một cơ chế giải nén bản lưu trữ có giới hạn và xác minh bao đóng (closure verification). Trước khi thực thi, chúng xác minh digest và kích thước bản lưu trữ, điểm khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload, mục tiêu và các tùy chọn Node được phép. Quá trình phân phối đã kiểm tra chạy ngoại tuyến, không cài đặt thêm phụ thuộc hay liên kết lại đồ thị. Mọi sự không khớp sẽ khiến thao tác bị từ chối kèm theo nguyên nhân; hãy dựng lại cho đúng mục tiêu yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một bản lưu trữ đã cài đặt.

Quá trình xét duyệt từ xa và phân phối đã kiểm tra sử dụng cùng một đầu dò owner gốc đã được xác thực. Đầu dò này xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime đã niêm phong và giao thức thực thi thường trú Netron riêng tư phiên bản 1. Đầu dò đo đạc mục tiêu bằng chính tệp thực thi Node thực tế của owner, độc lập với controller và shell đăng nhập SSH. Quá trình xét duyệt so sánh nền tảng, kiến trúc, phiên bản Node, ABI gốc, SHA-256 của tệp thực thi và libc với bên tạo ra từng artifact. Một commit framework khớp nhau không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của mình; owner cung cấp ràng buộc thực thi. Owner ID, PID và epoch của controller được kiểm tra trước khi phân phối, đăng ký và khởi chạy. Một giao thức không xác định, daemon bị gắn ghép hoặc quyền cấp phát đã thay đổi sẽ khiến thao tác bị từ chối. Các bước kiểm tra này bảo toàn các yêu cầu hiện có về vai trò và cô lập phía nhận (recipient-fencing); chúng không phải là một giao dịch phân tán giữa các nút. Một owner cũ hơn vẫn có thể chạy SDK tương thích riêng của ứng dụng mà không cần khai báo các khả năng biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá trị được ghi lại trong bản lưu trữ. Các đường dẫn module bổ sung, loader và preload không thể được chứng thực. Quá trình xác minh bootstrap của bản phát hành kiểm tra các cây Git theo từng lô có giới hạn, xác minh ứng dụng đóng băng tính toán `treeSha256` trong một lượt duy nhất (và các lượt khởi chạy kiểu cổ điển bỏ qua bước xác minh dư thừa trước khi nội kiểm), và sau khi khởi chạy, owner xác minh điểm vào của ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy cho phép CLI và Console phân biệt giữa lịch sử phân phối và bản phát hành mà một tiến trình thực sự đang chạy.

### Diễn giải lệnh khởi chạy từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Nút tiếp nhận đã khởi chạy ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của phía nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe ứng dụng trước khi thực hiện lại lệnh khởi chạy.

Controller có thể đọc chẩn đoán theo phạm vi của phía nhận sau khi mất phản hồi SSH. Nó phân biệt được kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lượt khởi chạy một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn được giữ lại trên nút tiếp nhận.

Quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra chưa hoàn tất duy nhất là những đầu dò kiểm tra sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể tách biệt mã ứng dụng của mình khỏi bản checkout của nhà phát triển. Bản phát hành được chọn của nó xác định bản lưu trữ và manifest sẽ dùng cho các lần khởi chạy trong tương lai. Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc, biến môi trường, vị trí dữ liệu và hạ tầng. Một stack chưa từng chọn bản phát hành nào sẽ tiếp tục khởi chạy từ working tree của nó.

Quá trình xét duyệt so sánh các đầu vào mã nguồn của cấu hình với commit của bản phát hành. Các câu lệnh import tương đối có thể trỏ tới các cấu hình đồng cấp hoặc tệp dùng chung ở bất kỳ đâu trong cùng một repository; những tệp đó và các thư mục cấu hình đi kèm đều tham gia vào bước kiểm tra. Một liên kết tượng trưng (symbolic link) được sử dụng và đích đã phân giải của nó đều cùng tham gia: chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte hiện tại giống hệt. Mọi liên kết được sử dụng phải được Git theo dõi, bao gồm cả các liên kết nằm trong đường dẫn thư mục; đích phân giải của nó phải nằm bên trong cùng repository và không được là đầu vào nguồn bị bỏ qua (ignored). Các quy tắc tương tự cũng áp dụng cho các liên kết được dùng bởi các tệp cấu hình đi kèm. Các liên kết chưa được theo dõi hoặc thoát ra ngoài repository, đích bị bỏ qua, mã được import từ bên ngoài repository và mã nguồn bên trong một Git submodule không có ràng buộc xác minh riêng đều sẽ bị từ chối xét duyệt.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập hợp các tệp được kiểm tra. Các tệp runtime bị bỏ qua thông thường, chẳng hạn như các secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là các đầu vào runtime mà byte của chúng không bị xác minh đối chiếu với commit bản phát hành. Ngoại lệ này không khiến mã được import bị bỏ qua hay đích bị bỏ qua của một symlink đang dùng trở nên hợp lệ. Biên nhận nguồn không chứng thực mọi tệp hoặc dịch vụ bên ngoài mà mã cấu hình đáng tin cậy có thể đọc.

1. Dựng bản phát hành của dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng cần một điểm vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng bootstrap phải phân giải bộ chuyển đổi Titan và Omnitron tương thích của riêng chúng. Theo mặc định, tệp bootstrap được đóng gói là `dist/bootstrap.js`. Thiết lập `releaseEntry` của ứng dụng để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy lệnh `omnitron --json stack prepare-release <project> <stack> <release>`. Quá trình chuẩn bị xác minh các bản lưu trữ và dàn dựng chúng trong một thư mục riêng tư. Lệnh này có thể chạy trong khi stack đang phục vụ lưu lượng. Một lượt chuẩn bị thành công có thể báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn dùng mã trước đó. Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"` có nghĩa là controller cần các khai báo từ ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn. Quản trị viên chạy `omnitron topology refresh <project> <stack> --release <release>` trong khi bản triển khai hiện tại vẫn đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng ứng dụng. Kiểm tra lại xét duyệt và chạy `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` để rà soát tài nguyên thực tế trước khi lên lịch dừng. Một bố trí (placement) yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>` và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các container khác của stack tiếp tục chạy, hãy rà soát `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các ứng dụng, tắt tự động khôi phục và bảo toàn quyền sở hữu hạ tầng cũng như bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ `--keep-infrastructure` khi kế hoạch đã rà soát bao gồm việc gỡ bỏ container. Luôn giữ sẵn bản phát hành trước đó hoặc working tree để phục hồi khi cần.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh trạng thái sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một lần khởi chạy thông thường tiếp theo, bao gồm cả quá trình phục hồi controller, sẽ chọn cùng một manifest đó. Việc tải lại dự án vẫn bảo toàn điểm vào vật lý của bản phát hành.

Controller lưu ID đã chọn và SHA-256 của manifest vào SQLite. Owner giữ các ứng dụng ở trạng thái bị cô lập trong khi định nghĩa của chúng thay đổi. Nếu owner bị mất xác nhận trong lúc chuyển đổi, hãy kiểm tra stack trước khi phát lệnh khởi chạy tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn quá trình khởi chạy.

Trước khi kiểm thử phục hồi sự cố controller, hãy kiểm tra để chắc chắn `execution.recovery.status` là `ready` cho thế hệ mới. Việc dừng hoặc khởi chạy một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Nếu xảy ra sự cố trước khi có chứng chỉ tiếp theo, owner thường trú vẫn tiếp tục phục vụ các ứng dụng của nó và supervisor sẽ chờ đối soát. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để hoàn tác (rollback), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy lại chính lệnh khởi chạy đó với ID bản phát hành trước đó. Nếu nguồn ban đầu là working tree, hãy dùng `omnitron stack start <project> <stack> --working-tree`. Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các lượt di trú cơ sở dữ liệu (database migration), thao tác ghi bên ngoài và các sự kiện đến trong thời gian ngừng hoạt động cần có kế hoạch tương thích và khôi phục riêng. Việc hoàn tác mã nguồn không khôi phục các dữ liệu đó.

Việc ghim cục bộ yêu cầu một execution owner độc lập đã kết nối trên macOS hoặc Linux cùng digest của tệp thực thi Node được ghi lại tại thời điểm dựng. Một phân bổ thuộc sở hữu của controller khác sẽ lấy bản phát hành từ controller đó. Một gateway cục bộ đang phục vụ thư mục tĩnh khả biến từ working tree không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng phụ thuộc vào script hoặc symlink nằm ngoài bản lưu trữ phải đóng gói phần phụ thuộc đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy áp dụng cùng quy trình chuẩn bị bản phát hành, dừng đã rà soát và khởi chạy tường minh khi một stack cục bộ thêm hoặc gỡ bỏ ứng dụng. Một stack phát triển chưa ghim sử dụng cùng giao ước owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và mục xét duyệt bản phát hành của Console sẽ cho thấy các đăng ký đang giữ lại nào sẽ bị cho ngừng hoạt động (retire). Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành đã chọn thay đổi.

1. Giữ lại cấu hình, bản phát hành trước đó và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm đầy đủ các bản lưu trữ producer cho bất kỳ ứng dụng nào được import. Chỉ riêng mã băm script của một worker dùng chung không thể ghim SDK mà nó import.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục đang giữ lại của nó bao gồm cả các ứng dụng đã bị xóa khỏi cấu hình mục tiêu. Sử dụng `--keep-infrastructure` khi cơ sở dữ liệu và các container khác của nó cần được giữ nguyên.
3. Khởi chạy bản phát hành mới một cách tường minh. Owner xác minh chính xác các thế hệ đã dừng, hủy bỏ các trình theo dõi nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và cho ngừng hoạt động các đăng ký nằm ngoài đồ thị mục tiêu. Sau đó nó cho phép khởi động bình thường theo thứ tự phụ thuộc. Nhật ký, artifact và hạ tầng đều được bảo toàn.
4. Xác minh bản phát hành quan sát được và sức khỏe của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh lệnh khởi chạy đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn trong SQLite. Khởi động hệ thống và tự động khôi phục không bao giờ tự ý xóa các ứng dụng đang giữ lại.

Để hoàn tác, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh bản phát hành trước của nó. Các đăng ký đã ngừng hoạt động trước đây sẽ được tạo lại từ các artifact đã niêm phong ban đầu đó. Một kế hoạch cũ, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; nó không được coi là một lượt gỡ bỏ thành công.

Đối với các lượt mở rộng đơn ứng dụng có thể đảo ngược trên một phía nhận công bố `stoppedStackReconciliation`, `omnitron stack check-release` và `omnitron stack start` chấp nhận `--infrastructure preserve --add-application <name>` (cho một ứng dụng độc lập không có phụ thuộc khởi động hoặc migration) và `--return-expansion <digest>` (cùng với `--deployment-review`) để quay trở lại một cách gọn gàng.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lượt dừng đã rà soát đối với toàn bộ các ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn công khai bền vững theo từng ứng dụng, và cũng không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy cây làm việc đã đăng ký hoặc một bản phát hành được chọn.
Một host cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không đồng nghĩa
rằng mã đang chạy đến từ bản checkout đó. Hãy kiểm tra định danh bản phát hành quan sát được
và điểm vào của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR;
việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**.
`stack start --working-tree` thay đổi các lần khởi chạy sau cho tất cả ứng dụng của nó và
yêu cầu dừng stack đó sau khi đã rà soát. `project reread` giữ nguyên bản phát hành được chọn.
Hiện tại không có công tắc bền vững cho từng ứng dụng giữa mã cây làm việc và mã bản phát hành.
Đừng tự ý thay thế payload đã cài đặt hoặc định nghĩa lại mục owner riêng tư để mô phỏng cơ chế đó:
việc này bỏ qua cơ chế lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững
trong quá trình khởi động, đọc lại và chẩn đoán, cùng với quá trình chuyển đổi owner được giới hạn phạm vi cho
các ứng dụng được chọn. Nó phải bảo toàn các định danh tiến trình khác, tồn tại qua sự cố gián đoạn
controller và giữ lại nguồn trước đó để rollback. Cho đến khi hợp đồng đó được triển khai và kiểm định,
một stack chứa các dịch vụ khoa học dùng chung hoặc dịch vụ production không được phép chuyển sang chế độ phát triển
như một cách sửa lỗi frontend.

### Sử dụng một ứng dụng từ dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được build độc lập.
Bản phát hành producer phải đã tồn tại trong kho lưu trữ bản phát hành của controller. Lấy
ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`;
Console hiển thị cùng mã băm đó trong mục **Releases → Built with → Manifest SHA-256**.
Ghi lại cả hai giá trị vào cấu hình consumer:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này
kiểm tra các cổng kiểm soát (gate) của producer, kích thước và mã băm của gói lưu trữ, điểm vào đóng băng, nguồn gói
và đích thực thi. Một gói lưu trữ cũ không có các bản ghi đó không thể được nhập vào.
Một bí danh (alias) của consumer chỉ đổi tên ứng dụng trong stack của nó; nó không build lại
gói lưu trữ hay thay thế SDK của producer. Consumer mang chính xác các byte manifest của producer
và gói lưu trữ của nó, nên nó vẫn tự chứa đầy đủ ngay cả khi bản phát hành producer độc lập
sau này bị xóa khỏi kho lưu trữ. Các lần nhập lồng nhau bảo toàn mọi tham chiếu producer
và kết quả gate độc lập của nó.

Trong **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem kho lưu trữ và commit của producer,
commit SDK, đích thực thi và chuỗi manifest. Đầu ra văn bản và JSON của CLI hiển thị cùng thông tin nguồn gốc theo từng ứng dụng.
Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các đầu vào build đã được ghi nhận;
các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng cài đặt bản phát hành **cục bộ** đã xác minh.
Chuẩn bị và chọn bản phát hành consumer như mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer
phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong gói lưu trữ.
Thư mục làm việc mặc định của nó là gói đã cài đặt. Một `cwd` tường minh có thể trỏ tới dữ liệu khả biến bên ngoài,
nhưng không được đưa trở lại mã runtime hoặc phụ thuộc từ một bản checkout phát triển. Một mục `releaseFrom`
không thể đồng thời ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật watcher.

Quá trình chuẩn bị xác minh mã mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết
và cấu trúc liên kết (topology) vẫn chưa được biết cho đến khi khai báo của nó khả dụng thông qua vòng đời ứng dụng bình thường;
một lần nhập chưa được phân giải sẽ được báo cáo tường minh. Khi thay thế một bản phát hành được chọn, các kiểm tra di trú (migration)
so sánh gói producer thực tế và các tệp migration hiện có của nó. Thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi
sẽ chặn quá trình cập nhật.

Triển khai từ xa đối với một ứng dụng được nhập sẽ bị từ chối trước khi thực hiện cấp phát tài nguyên hoặc thay đổi đăng ký.
Nó cần các khai báo triển khai do producer ghi lại và một remote owner tương thích; một lần nhập cục bộ không cấp các khả năng đó.
Các local owner cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy.
Bản phát hành được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào được trình bày như một định danh tiến trình hiện tại đã xác nhận.

### Gắn kết artifact bản phát hành trong dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần
các tệp được đóng gói trong một artifact ứng dụng. Ví dụ, một gateway có thể phục vụ
thư mục `dist/public` của một ứng dụng được ghim tên là `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó
và stack không nên khởi chạy tiến trình web nào. Trình build bản phát hành sẽ bao gồm
artifact được tham chiếu, kiểm tra khai báo gắn kết và ghi lại mọi chương trình migration được khai báo.
Việc build bản phát hành consumer đầu tiên không yêu cầu stack đang chạy hoặc bản cài đặt consumer có sẵn.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron
xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc tại `target`.
Chẩn đoán stack trong CLI và Console nêu rõ tên ứng dụng, dịch vụ và đích
vẫn đang chờ được chọn. Topology có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime`
để liên kết đầu ra bền vững của nó với các byte đã được chấp thuận cho lần khởi chạy.
Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế
tiêm phụ thuộc (dependency injection) của Titan trước khi các eager provider khởi tạo. Điều này không thêm phụ thuộc vào
Omnitron cho bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt riêng tư. | Ghi lại định danh producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo không rõ nguồn gốc hoặc từ chối thao tác yêu cầu thông tin này. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra
`RuntimeOriginVerificationError`. Các lỗi này không bao giờ trở thành ngữ cảnh `unavailable`.
Các tiến trình con được bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã kiểm tra.
Phát triển trên cây làm việc vẫn giữ nguyên đường dẫn nạp thông thường.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập giữ lại
bản phát hành, manifest, gói lưu trữ, commit dự án và commit SDK gốc của producer.
Consumer ghi lại bản phát hành được chọn và bí danh ứng dụng một cách riêng biệt.
Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc.
Khi một owner tương thích xác minh liên kết consumer, CLI và Console nhóm các ứng dụng của nó
dưới bản phát hành được chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng.
Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm lẫn là các triển khai xung đột.
Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ giữ nguyên ý nghĩa ban đầu.
Các bản nhập từ xa vẫn tuân theo các hạn chế triển khai đã mô tả ở trên.

`ownerAttestation` có giá trị tường minh là `null`: xác minh payload lúc khởi động không phải là
biên nhận khởi chạy của owner tiến trình hay xác minh liên tục bộ nhớ đang chạy. Một
owner cũ hơn có thể thực thi ứng dụng trong khi định danh khởi chạy của nó vẫn
chưa được báo cáo. SDK ứng dụng không thể bổ sung các khả năng owner không được hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))`
trước khi bắt đầu công việc. Lệnh này xác minh điểm vào script thực tế; biến môi trường,
Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế cho việc này.
Các DTO trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và
`parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần
import các API hệ thống tệp hoặc tiến trình. Việc phân tích cú pháp xác thực sáu trường định danh;
nó không phê duyệt một artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một trình thu thập dữ liệu, hãy commit một phiên thu nạp cùng ngữ cảnh này trước khi mở
một luồng bên ngoài, và bảo toàn định danh phiên đó xuyên suốt quá trình xử lý hạ nguồn.
Không dán nhãn lại các hàng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime hiện tại
của bộ tổng hợp. Hãy giữ tường minh các bằng chứng lịch sử bị thiếu.

### Đóng gói bản phát hành riêng của dự án {#package-a-project-specific-release}

Sử dụng điểm vào headless `@omnitron-dev/omnitron/release-archive` khi một
dự án thêm manifest đã ký hoặc các artifact native riêng của mình. Đưa các tệp đã được phê duyệt
vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi gói lưu trữ cũng hỗ trợ các liên kết tương đối
nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi
và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền bảo vệ bản phát hành hiện có
khi hai trình build hoàn thành cùng một lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án. Commit dự án được chọn quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một importer của workspace. Controller phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ gốc với giá trị băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng và kiểm tra các tệp package đã cài đặt. Không cần một bản checkout Omnitron nằm cùng cấp. Các tệp lưu trữ phải chứa `gitHead` đầy đủ; các package cũ hơn không có bằng chứng đó sẽ không thể xác lập commit framework của chúng. Thông tin xác thực registry thuộc về cấu hình của trình quản lý gói, không nằm trong manifest của release.
- **Tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework cục bộ trong Git. Cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`. Trình build release sẽ build độc lập commit đó từ nguồn đã chọn, so sánh nội dung package với các tệp lưu trữ, kiểm tra giá trị băm SHA-512 trong lockfile của chúng và xác minh các tệp package đã cài đặt. Không bắt buộc phải có nhà cung cấp hosting hay tên nhánh cụ thể. Một manifest do dự án tiêu thụ tự ghi không thể tự mình xác lập nguồn gốc package.
- **Bản checkout được liên kết.** Để phát triển framework, hãy trỏ các liên kết workspace tới một bản checkout Omnitron duy nhất. Controller sẽ build các package được liên kết từ bản clone sạch của nó. Việc trộn lẫn các package framework được liên kết và từ registry sẽ làm bản build thất bại.

### Đọc kết quả build {#read-the-build-result}

Một manifest được giữ lại có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là release đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một kết quả gate và artifact đã được ghi nhận. `release build` thoát với mã **0** chỉ khi mọi kiểm tra được ghi nhận đều đạt và không có artifact nào thất bại, **1** khi có một kiểm tra hoặc artifact thất bại, và **2** khi các kiểm tra bị thiếu hoặc chưa hoàn tất (bao gồm `--skip-gates`, quá thời gian chờ và các kiểm tra bị dừng đột ngột). Lỗi thất bại được ưu tiên cao hơn các kiểm tra chưa hoàn tất. Các signal và ngoại lệ build xảy ra trước đó vẫn giữ nguyên mã thoát khác 0 thông thường của chúng.

Console đánh dấu một bản build không thành công là thất bại, hiển thị lý do cụ thể của gate hoặc artifact, và giữ lại release ID, manifest, nhật ký và từng kết quả riêng lẻ để chẩn đoán. Các kiểm tra build thành công không đồng nghĩa với việc được phép triển khai: quá trình kiểm duyệt đích đến, nguồn, runtime, vai trò và vòng đời vẫn tiếp tục chạy khi chọn release.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí repository và mức độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì API của nhà cung cấp hosting để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng, bản sao lưu (mirror) và repository cục bộ đều dùng chung một giao ước. Repository của package chính thức là giá trị mặc định do metadata của nó cung cấp, không phải yêu cầu bắt buộc của nền tảng.

Giữ các cấu hình mặc định của dự án bên cạnh các release gate hiện có trong tệp `package.json` của workspace:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một `refs/heads/...` đầy đủ yêu cầu commit chính xác phải thuộc nhánh đó; một `refs/tags/...` đầy đủ yêu cầu commit phải khớp với tag đó. Việc bỏ qua trường này không ngầm hiểu là `main`. Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân theo một thứ tự duy nhất: cấu hình ghi đè cho bản build, `omnitron.framework` đã commit, sau đó là metadata repository của framework package đã khóa trong lockfile. Các package cũ không có metadata repository sẽ dùng repository được khai báo của builder package. Phát triển theo dạng liên kết (linked development) sử dụng bản checkout được liên kết của nó trừ khi có một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ sẽ báo lỗi thay vì âm thầm chọn nguồn khác.

Một cấu hình ghi đè có chủ đích theo từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một SDK repository khác hoặc cung cấp bất kỳ cấu hình ghi đè biến môi trường không rỗng nào đều yêu cầu một phiên quản trị viên hiện hành và một bản ghi ý định kiểm toán bền vững trước khi quá trình build bắt đầu. Các script từ mã nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của controller. Nhật ký kiểm toán chỉ ghi lại tên các biến môi trường, không bao giờ ghi giá trị của chúng. Một đối tượng môi trường rỗng không được tính là cấu hình ghi đè. Người vận hành vẫn có thể build các dự án đã đăng ký bằng các thiết lập nguồn đã commit và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập hiện tại của người dùng hệ điều hành gọi lệnh; việc kiểm tra tính hợp lệ của môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trên trình duyệt có thể xác thực cùng yêu cầu đó bằng hàm thuần `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả về giao ước `FrameworkSource` và từ chối các trường không xác định, các ref mơ hồ và thông tin xác thực; nó không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản build thông thường không cần thêm trường nào. CLI và Console báo cáo repository, ref và commit chính xác đã chọn trong tiến trình build. Các cấu hình ghi đè được ghi nhận cùng với yêu cầu build, và manifest kết quả lưu giữ repository đã phân giải, commit chính xác cùng mọi ref bắt buộc. Console vô hiệu hóa tùy chọn ghi đè nếu không có quyền quản trị viên hiện hành hoặc khi một controller cũ hơn không báo cáo hỗ trợ tính năng này; các controller đó giữ nguyên hành vi chọn nguồn trước đây. Thông tin xác thực phải được lưu trong SSH agent hoặc credential helper của Git; các URL chứa mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client riêng của pnpm. Workspace sạch được chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình của người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng. Các registry theo scope, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như quá trình frozen install. Quá trình xác minh bản tải xuống không bao giờ thực thi các lifecycle hook của package hay `.pnpmfile`. Dữ liệu nén gốc phải khớp với giá trị SHA-512 đã commit trước khi nội dung bên trong có thể xác lập danh tính package.

Hãy chạy controller trong một môi trường thông thường không có các biến chuyển hướng repository hoặc object của Git như `GIT_DIR` hay `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn sẽ từ chối các cấu hình ghi đè này vì chúng có thể làm thay đổi repository được kiểm tra. Trình thực thi release kế thừa các biến môi trường xung quanh. Một yêu cầu registry nội bộ đòi hỏi phải xóa một biến môi trường sẽ bị từ chối trước khi khởi chạy worker; một môi trường không đầy đủ không được xem là môi trường tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản Git checkout cục bộ của dự án đã đăng ký cung cấp commit được chọn của nó; không cần dịch vụ lưu trữ mã nguồn dự án có thể truy cập qua mạng để clone các đầu vào cục bộ đó. Hãy chỉ định tường minh một SDK repository cục bộ khi commit của nó chỉ có trên máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản clone sạch, thực hiện frozen install cùng các gate đã khai báo và xác minh nội dung tệp lưu trữ. Cần có các dependency đã chuẩn bị sẵn hoặc một registry có thể truy cập; việc chọn Git cục bộ không làm cho các package còn thiếu trở nên khả dụng. Đối với bản build hoàn toàn ngoại tuyến, hãy chuẩn bị trước các dependency đó và mọi fixture cho gate.

Việc phát hành mã nguồn lên remote là một quan sát riêng biệt tại thời điểm build. Một repository cục bộ có thể là đầu vào build hợp lệ mà không cần phải được đẩy lên remote. Lỗi mạng hoặc không thể kiểm tra quan hệ tổ tiên (ancestry) được ghi nhận là **unverified**, không phải bằng chứng cho thấy commit chưa được phát hành. Chỉ riêng các nhánh theo dõi remote được lưu đệm (cached remote-tracking branches) không đủ để xác lập việc đã phát hành lên remote. Chính sách `release.requireOnRemote` của stack quyết định liệu việc xác nhận đã phát hành lên remote có bắt buộc để triển khai hay không. Khi bỏ qua hoặc đặt là `false`, việc phát hành lên remote không phải điều kiện tiên quyết; release vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, bao gồm cả đối với các producer được nhập vào. Các cấu hình ghi đè nguồn không bỏ qua các gate, kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ chỉ ra nơi ứng dụng đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, dependency và các gate đã khai báo phải sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` xác định nguồn framework và số lượng package. Dùng cờ `--json` trên CLI để kiểm tra các phiên bản npm và giá trị băm toàn vẹn đã được ghi nhận. Trên một stack từ xa, một bản release từ registry yêu cầu execution owner đã được xác minh và Node target tương thích. SDK ứng dụng của nó vẫn giữ nguyên đồ thị phụ thuộc đóng gói chính xác do producer xác định; nó không bắt buộc phải dùng chung commit SDK với owner. Chỉ nâng cấp riêng backend có thể để lại một owner cũ hơn tiếp tục quản lý các ứng dụng.

Quá trình kiểm duyệt release thu thập bằng chứng native thông qua cùng thông tin xác thực SSH đã đăng ký, xác minh host và endpoint Netron riêng tư như khi cài đặt. Nó không suy diễn tính tương thích từ phiên bản daemon công khai hay yêu cầu ứng dụng phải sử dụng SDK của controller. Đầu dò managed-owner từ xa hiện tại hỗ trợ các bản cài đặt Linux systemd; bản cài đặt cục bộ xác minh owner thường trú và tệp thực thi native trên máy cục bộ. Việc thay đổi owner hoặc quyền cấp phép của controller sẽ làm mất hiệu lực của bằng chứng. Một owner không khả dụng, target chưa hoàn chỉnh hoặc daemon bị gắn kết cứng sẽ bị từ chối trước bất kỳ quá trình di trú hay khởi động lại ứng dụng nào. Hãy khắc phục điều kiện đã nêu và lặp lại bước kiểm tra release; việc thay đổi dấu thời gian build không tạo nên tính tương thích.

Ghim `--project-commit` để tái tạo lại một bản build. Đối với các nguồn được liên kết, `--omni-commit` chọn một bản sửa đổi (revision). Đối với các package từ registry, cờ này kiểm tra commit chính xác đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tài nguyên tĩnh cho môi trường gateway của stack đó. Quá trình triển khai giữ lại các thư mục build đang được mount bởi các gateway đang chạy và đã dừng, bao gồm cả các gateway cũ hơn mount trực tiếp một bản build. Liên kết `current-<project>-<stack>` bị thiếu không làm trỏ nhầm sang bản build khác: điểm mount ban đầu vẫn được bảo vệ khỏi quá trình dọn dẹp lưu trữ. Các tab trình duyệt hiện có vẫn giữ được quyền truy cập vào các tài nguyên có mã băm nội dung khi một bản build mới hơn được phát hành.

`--keep-source` giữ lại các bản clone dùng để build sau khi thành công. `--skip-gates` ghi nhận các gate ở trạng thái chưa chạy; cờ này không tạo ra một release đã được xác minh phù hợp cho một stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace như các release gate, hãy khai báo tên script của chúng trong tệp `package.json` của workspace. Ví dụ: đặt `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` khi cả hai script đều tồn tại. Mỗi script chạy theo thứ tự thông qua `pnpm run` với giới hạn thời gian cho từng gate (`1..1440` phút nguyên; các gate không được liệt kê mặc định là `120` phút và mỗi `GateOutcome` ghi lại `timeoutMs`). Tên gate không xác định hoặc thời gian chờ nằm ngoài phạm vi hợp lệ sẽ làm thất bại cả bước xem trước lẫn bước build, và trình build sẽ xác minh lại chính sách gate đã ghim trong Git cùng nội dung script trước mỗi gate. Một script bị lỗi hoặc bị gián đoạn sẽ khiến mọi gate phía sau được đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace. Một dự án cung cấp đồng thời cả danh sách này (hoặc `gateTimeoutMinutes`) và `scripts/gates.mjs` sẽ không vượt qua bước kiểm tra hợp lệ.

Hãy đọc kết quả gate và danh sách artifact trước khi triển khai. Manifest mô tả những gì đã được build; nhật ký kiểm toán của daemon mô tả release nào đã được một stack tiếp nhận.

## Hiểu rõ những gì được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là một bản build được lưu trữ có thể triển khai lên nhiều stack; việc build hoặc tải xuống bản release đó không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều mà bằng chứng xác lập |
| --- | --- |
| Release manifest | Các commit mã nguồn, các cổng build (build gate) và các artifact đã đóng gói |
| Danh mục stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi kiểm toán `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì các probe đã đo lường, trên stack nào và tại thời điểm nào |
| Ảnh chụp công bố Git (Git publication snapshot) | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, chọn dự án và mở **Releases**. **Deployment state** liệt kê các stack của dự án, vị trí triển khai (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trên trang chi tiết của release và stack. Các liên kết stack và release kết nối các chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận khi mức tải trung bình 5 phút của một build host vượt quá số lõi CPU tại thời điểm hoàn tất kiểm tra; kết quả của các cổng kiểm tra vẫn được tách biệt.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình trong đó chỉ có stack từ xa đang chạy. Một release lịch sử nằm cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build ấy sau các lần cập nhật về sau. Các owner đã được cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh: release ID, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời gian xác minh sẽ đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy được quan sát đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và tình trạng trộn lẫn nhiều release vẫn được hiển thị rõ ràng. Biên nhận xác định artifact đã được tiếp nhận lúc khởi chạy; nó không liên tục kiểm tra mã đã được nạp vào bộ nhớ. Không bao giờ suy diễn danh tính khởi chạy từ bản ghi kiểm toán gần nhất, tên thư mục hay dấu hiệu build-cache. Một node không thể kết nối hoặc yêu cầu danh mục thất bại vẫn giữ trạng thái chưa xác định, chứ không phải là đã dừng hay trống. Biên nhận khởi chạy tin cậy node, process owner và hệ thống tệp cục bộ; chúng không phải là chứng thực từ xa có chữ ký để chống lại một host bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận của nó. Trình đọc dùng chung yêu cầu hai giá trị này phải khớp khi owner cung cấp generation. Điều này áp dụng cho các thread worker, process pool và các ứng dụng chỉ có worker không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế một tiến trình con sẽ làm mất hiệu lực của biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, việc thay thế tự động sẽ lặp lại bước xác minh tệp thực thi ban đầu và môi trường loader trước khi sinh tiến trình mới. Khi tập thành viên đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận chính xác các tiến trình con supervisor và pool worker đang hoạt động được quan sát xuyên suốt quá trình kiểm tra đó. Một tệp bị thay đổi, tiếp nhận thất bại, thiếu worker hoặc lệnh dừng đồng thời sẽ giữ nguyên lý do ở trạng thái **unreported** một cách tường minh. Do đó, quá trình tái chế worker bình thường có thể khôi phục biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một lần thay đổi kích thước hoàn tất một phần có thể xác nhận các thành viên thực tế; tính sẵn sàng và số lượng worker được yêu cầu vẫn là hai quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bằng một PID dương. Các owner cũ hơn không có generation vẫn giữ nguyên cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner đã cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ cập nhật backend thôi thì không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi replica vật lý mang generation và biên nhận riêng; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm release hiện tại chưa được báo cáo hoặc lịch sử/danh mục không khả dụng; `1` có nghĩa là lỗi lệnh. JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. JSON của `list` và `show` cũ hơn vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của trường đó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Inspect installed files** trên hàng Deployment state của stack, hoặc `--inspect-installed` trong CLI. Đây là thao tác tường minh, chỉ đọc dành cho người xem; nó không bao giờ chạy trong quá trình thăm dò trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lượt đọc này với các quan sát mới từ owner về tiến trình, thời điểm bắt đầu và điểm vào, sau đó tính hàm băm cho các archive được giữ lại và bootstrap hiện tại. Controller đối chiếu SHA-256 **và số byte** của archive với mọi manifest của dự án phù hợp.

Kết quả tách biệt release nền được giữ lại khỏi các sửa đổi đã cài đặt. Bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng thái **modified**. Các archive được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên đều hiển thị rõ ràng dưới dạng nhập nhằng. Trên các bản cài đặt đóng băng, `InstalledArtifactObservation` cũng có thể mang tối đa hai `retentionPins` (`{ releaseId, manifestSha256 }` từ biên nhận v2 riêng tư, bị xóa khi gặp `changed-during-inspection`) chỉ đóng vai trò gợi ý giữ lại tích cực — không bao giờ là bằng chứng về mã đã nạp và không bao giờ là quyền xóa các release chưa được ghim. Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các trường hợp thiếu archive, backend node không được hỗ trợ, build stamp không khả dụng, lỗi catalog và thay đổi trong lúc kiểm tra vẫn được báo cáo rõ ràng, thay vì trở thành một kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các sửa đổi, tính nhập nhằng hoặc kiểm tra chưa hoàn tất cũng thoát với mã `2`.

Quá trình kiểm tra có giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, tám archive mỗi bản cài đặt, 512 MiB mỗi archive và 2 GiB dữ liệu archive đầu vào mỗi node. Các tiến trình con xử lý archive có thời hạn 10 giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do giới hạn thời gian. Các bản cài đặt lớn hơn hoặc thiếu nguồn yêu cầu một cuộc điều tra tính toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hay nội dung archive nào được chấp nhận từ người xem.

Nhãn trung lập **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** có nghĩa là manifest đã ghi nhận kết quả công bố mã nguồn dương tính. **Git: unpublished source** có nghĩa là manifest đã ghi nhận kết quả âm tính, bao gồm cả nguồn được chỉ định rõ là cục bộ. **Git: unverified** có nghĩa là trình build không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng nguồn, không phải việc thực thi trên localhost, trạng thái tải lên artifact-store hay tình trạng khả dụng hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các ref từ xa được lưu trong cache không thể xác lập việc công bố. Các manifest cũ hơn vẫn giữ quan sát remote-tracking yếu hơn do trình build trước đó thực hiện; việc nâng cấp Console không làm tăng độ tin cậy hay viết lại các biên nhận đó. Hãy build lại để thu được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để một lần nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hoặc thao tác rollback.

Các cấu hình được nhập giữ nguyên runtime namespace của chúng. Trạng thái triển khai nối namespace đó với dự án/stack chuẩn và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn giữ trạng thái chưa chắc chắn một cách tường minh; không cần đăng ký thêm dự án nào.

Điểm vào `@omnitron-dev/omnitron/release-reading` an toàn cho trình duyệt xuất ra `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và kiểm toán hiện có mà không cấp phát, khởi động, dừng hoặc triển khai bất cứ thứ gì; `preparationFromRun` và `deploymentConfirmed` từ chối các lượt chạy issuer hoặc triển khai có bước báo cáo `remoteOutcome === 'unconfirmed'`.

## Danh tính phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các override `file:` và `link:` tương đối được phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các phụ thuộc bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các archive đã commit.

Bundle cục bộ mang theo các gói workspace và các override archive `file:` cục bộ. Nó yêu cầu pnpm cung cấp các override hiệu lực, xác thực tên gói của từng archive, đồng thời ghi nhận phiên bản và SHA-256 của gói vào `BUNDLE.json`. Đích triển khai sẽ cài đặt chính xác các byte đó. Một archive bị thiếu hoặc một archive nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại lần nữa trước khi bundle hoàn tất; việc thay đổi một archive trong lúc đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và các lockfile cũng tham gia vào bộ nhớ đệm build của ứng dụng, kể cả các bản thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn sử dụng cùng override với các bên tiêu thụ bắc cầu. Các override phiên bản trên registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trên đích triển khai; cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ override archive cục bộ, và xác minh một lần cài đặt sạch trước khi triển khai.

### Xác minh một phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên bản chính xác với SHA-512 đã lưu của nhà phát hành. Một lượt tải lên đã được chấp nhận, một distribution tag và một tarball có thể tải xuống có thể trở nên khả dụng tại những thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một cache mới để sử dụng cùng chỉ mục như khi cài đặt. Nếu lượt đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận ban đầu và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh SHA-512 của các byte đã tải xuống với cả giá trị integrity trên registry và biên nhận chuẩn bị (Omnitron 0.4.49 ghim Xec `0.13.11` và Kysera `0.10.8`). Khi toàn bộ lô đều khớp, hãy cập nhật các manifest và lockfile cùng lúc. Giữ mọi ngoại lệ về độ tuổi phát hành tối thiểu giới hạn trong phạm vi một phiên bản gói chính xác, đã được xác minh. Chạy hai bản build từ hai checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và đích. So sánh runtime, các archive ứng dụng và tài sản tĩnh, sau đó kiểm thử việc tiếp nhận các archive kết quả đối với runtime đích. Các đăng ký release đang hoạt động tiếp tục tham chiếu đến digest ban đầu của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ xa gán một operation ID cho quá trình cấp phát và phân phối qua các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung một host và một tên ứng dụng vẫn có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu giữ trong bộ nhớ của controller. Một controller cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó đằng sau một nút điều khiển tường minh. Sử dụng **Audit** cho các lượt khởi chạy đã ghi nhận và **Releases** cho bằng chứng về artifact mà một tiến trình đã nạp.

## Kiểm tra các bản checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một bản checkout Omnitron nằm cùng cấp. Trình dựng bản phát hành (release builder) tái tạo bố cục tương đối đó bằng các bản clone sạch từ các commit đã ghim. Công cụ của ứng dụng có thể sử dụng cùng cơ chế kiểm tra này thông qua entry point chỉ dành cho Node là `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối nhiều thư mục gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra xem các liên kết đã cài đặt và các package manifest có tồn tại hay không. Các dependency đã xuất bản không cần bố cục checkout cùng cấp. Không được thay thế bước kiểm tra này bằng một giới hạn số lượng liên kết cho phép: việc thêm một module framework không làm thay đổi khả năng tái tạo của bố cục.

Khi xác minh một lockfile tiền nhiệm đã vá trong lần chuyển đổi scoped registry đầu tiên, `@omnitron-dev/omnitron/source-layout` cũng export `previousPrismLayout(lockfile, selector, digest)` (yêu cầu selector `'@omnitron-dev/prism@<semver>'` chính xác và mã băm SHA-256 gồm 64 ký tự hex khớp với `patchedDependencies` của lockfile và `patch_hash` của mọi snapshot Prism). `readReleaseGraph` và `readFrameworkLayout` tiếp tục từ chối mọi bản vá cục bộ `@omnitron-dev/*` trên các bản phát hành ứng viên.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Một chứng thực (attestation) ghi lại những gì các probe đã đo đạc về một bản phát hành trên một stack được đặt tên. Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động bình thường.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị sẵn các probe riêng của bản phát hành trên node của stack và chạy chúng dưới hợp đồng thuê triển khai (deployment lease) của stack đó. Dự án tự cung cấp phần cài đặt probe của mình. Daemon ghi lại kết quả và nguồn gốc của mã nguồn probe.

Để gửi lên một kết quả đã thu thập sẵn thay vào đó:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới của chứng thực dựa trên lịch sử triển khai. Một lần probe thất bại đã được ghi nhận vẫn giữ nguyên là thất bại; việc lưu kết quả không biến nó thành một cổng kiểm tra đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong tệp cấu hình daemon và giữ thông tin xác thực của nó trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Thao tác pull kiểm tra bản phát hành nhận được trước khi đưa vào sử dụng cục bộ. `--root <dir>` thay đổi thư mục gốc bản phát hành cục bộ. `push --repair` ghi đè lại các đối tượng khi phát hiện kho lưu trữ bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên build node {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với địa chỉ loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một tuyến SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các build job và Console đều dùng chung cấu hình này.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ (local forwarding) tới địa chỉ loopback dạng số và cổng đã khai báo. Giới hạn khóa của tài khoản đó chỉ tới đích này. Tắt các phiên shell, agent forwarding, PTY và remote forwarding. Khóa riêng tư đã mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến này, hãy xác minh dấu vân tay máy chủ SSH thông qua bước đăng ký node hoặc một kênh đáng tin cậy khác. Khóa S3 kiểm soát quyền truy cập độc lập. Giới hạn quyền ghi theo các đối tượng thuộc dự án của nó và chỉ cấp cho các bên đọc quyền tối thiểu cần thiết để tải các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đã cấu hình. Thao tác kiểm tra này chỉ đọc cấu hình. Hãy xác nhận khả năng truyền tải thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo nó về trên một máy chủ khác và so sánh mã băm SHA-256 của index. Tuyến SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra lại index trên S3. Các endpoint loopback trên những máy khác nhau trỏ tới các dịch vụ riêng biệt trừ khi tuyến SSH được cấu hình. Hãy nâng cấp tất cả client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi các index định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các bên tiêu thụ. Cấp quyền PUT có điều kiện và GET cho bên ghi trên các đối tượng dự án của họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc. Bên đọc phải không thể ghi, một builder phải không thể ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh đối với một index đã biết phải thất bại. So sánh mã băm index thực tế và các byte của tệp nén sau khi pull trên từng máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và reverse forwarding, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho mỗi node và đảm bảo tài khoản có thể đọc các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` có hiệu lực và thử nghiệm cả một đích được phép lẫn một đích bị từ chối. Lưu giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với thao tác ghi có điều kiện. Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi unsigned-trailer giả mạo trong các điều kiện được nêu trong cảnh báo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không thay thế cho việc xác minh chữ ký yêu cầu. [Cảnh báo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Lưu giữ các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune sẽ báo cáo những gì nó sẽ xóa. Qua RPC (`OmnitronRelease.prune`) và trong Console **Releases → Prune**, việc xóa yêu cầu mã băm `review` dạng hex gồm 64 ký tự do bước xem trước trả về (`apply: true` kiểu cũ sẽ bị từ chối) và hỗ trợ giới hạn phạm vi theo từng dự án. Quá trình dọn dẹp được áp dụng sẽ bảo vệ các bản phát hành được nêu trong các bản ghi triển khai mới nhất và các lựa chọn stack đang hoạt động (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng worker hoặc consumer). Nếu lịch sử đó không khả dụng hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp thông thường sẽ từ chối thực hiện. Cơ chế bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động lưu giữ các artifact khôi phục và điều tra các lần triển khai ngoài luồng trước khi xóa.

Việc lưu giữ artifact chỉ là một phần của quá trình khôi phục. Ứng dụng trước đó vẫn phải tương thích với schema hiện tại. Xem [Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

### Loại bỏ tệp lưu trữ sau khi xác nhận {#post-confirmation-archive-retirement}

Trong kho lưu trữ bản phát hành riêng của daemon mặc định trên controller (bị bỏ qua bất cứ khi nào `OMNITRON_RELEASES_DIR` được thiết lập, có bản build đang chạy hoặc đang xếp hàng, nhật ký kiểm toán không khả dụng, hoặc bất kỳ stack nào có thao tác chưa hoàn tất, bằng chứng phân bổ chưa đầy đủ hay bản phát hành ứng dụng chưa được xác nhận), một lần triển khai hoặc chuyển giao mới được xác nhận sẽ tự động loại bỏ các tệp lưu trữ ứng dụng lỗi thời không còn được tham chiếu:

- **Các tập được bảo vệ:** giữ lại 5 bản build hoàn chỉnh mới nhất cho mỗi dự án vật lý (danh tính `project` + `omni`), các lựa chọn stack đang hoạt động, xác nhận khởi chạy, đích triển khai đang hoạt động và các bản phát hành rollback, bản phát hành worker/consumer, chuỗi producer đã nhập, các bản checkout có `src/`, và các luồng truyền tải `files:job:*` đang hoạt động.
- **Giải phóng quyền xuất bản đã sử dụng:** chỉ giải phóng một Files publication grant đã sử dụng sau khi duyệt ngược một chuỗi triển khai được xác nhận liên tục qua ít nhất hai lần thay thế đã xác nhận (`depth >= 2`, bảo toàn khả năng rollback) và xác minh transfer job duy nhất đã hoàn tất khớp với inode của thư mục bản phát hành vật lý.
- **Tách nguyên tử và thu hồi ở bên nhận:** dưới khóa ghi SQLite, kiểm tra lại quyền sở hữu, đổi tên một cách nguyên tử từ `<release>/artifacts` sang `<release>/.retired-artifacts`, và chỉ hủy liên kết (unlink) các tệp lưu trữ `.tar.gz` đã được xác minh (cô lập các tệp lưu trữ bị hỏng hoặc chưa hoàn chỉnh thay vì xóa các byte chưa xác minh). Thư mục bản phát hành, các đường dẫn gateway `statics/`, `manifest.json` và nhật ký chuẩn bị vẫn được giữ nguyên vẹn, các cây cài đặt worker không bị chạm tới, các bản phát hành đã loại bỏ sẽ bị đưa ra khỏi danh sách có thể triển khai (`loadRelease` từ chối với lỗi `'The release archives have been retired'`), và kết quả được ghi kiểm toán là `release.retention.archived` hoặc `release.retention.deferred`. Sau khi việc thăng cấp controller đã xác nhận loại bỏ một tệp lưu trữ lỗi thời ở cục bộ, controller cũng thông báo cho các slave nhận đang nhàn rỗi thông qua `OmnitronFileNode.confirmArchiveRetirement` (khi `OMNITRON_RELEASES_DIR` không được thiết lập) để tách và xóa an toàn các tệp lưu trữ bản phát hành lỗi thời đã xác minh cùng các cây cài đặt đã được chứng minh là đã dừng thông qua thao tác duyệt descriptor `O_NOFOLLOW` (ghi kiểm toán `release.retention.recipient-archived` hoặc `release.retention.recipient-deferred`), đồng thời xử lý lại tối đa 4 tác vụ dọn dẹp bên nhận bị trì hoãn lâu nhất trong các lần khởi chạy được xác nhận tiếp theo.

## Tích hợp công cụ của dự án {#project-tool-integration}

Các probe và công cụ tài khoản đặc thù của ứng dụng thuộc về kho mã nguồn của ứng dụng. Omnitron cung cấp lớp truyền tải node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Namespace lấy từ tên dự án đã đăng ký, viết hoa toàn bộ và thay thế dấu câu bằng dấu gạch dưới. Các giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó sử dụng một tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư đóng vai trò là môi trường kiểm thử tích hợp mà không đưa danh tính của nó trở thành một phần của framework.

Các công cụ TypeScript phía vận hành có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là một entry point dành cho server/CLI: hãy giữ nó tách khỏi các bundle trình duyệt và để daemon lưu giữ thông tin xác thực truyền tải trong vault của mình. CLI thông thường và các pipeline trên Console vẫn là giao diện chính để chạy và theo dõi việc triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị xong bản build. Để biết liệu nó có kích hoạt đúng ứng dụng dự định hay không, hãy kiểm tra riêng biệt đích đã lưu và biên nhận thực thi. Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải là tuyến đường dự định không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện không có lần thử lại hoặc phụ thuộc. Đích này ràng buộc dự án, stack, node ID, commit vận hành, revision và mã băm artifact. Node phải khớp với bước đó. |
| Đây có phải là yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID của lần chạy và Pipeline, revision định nghĩa kỳ vọng, đích và mã băm rà soát tùy chọn. Một lần chạy có tham số hóa không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu cả lần chạy và bước Xec đơn lẻ đều thành công, mã thoát bằng 0 và dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi. Nó loại bỏ các dòng không liên quan từ các controller cũ hơn vốn bỏ qua phạm vi. Một tuyến đã lưu không cấp bất kỳ thẩm quyền nào. Để xem trạng thái tiến trình hiện tại, hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Dựng các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí phân bổ stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra chi tiết các commit, cổng kiểm tra và artifact |
| `omnitron release attest <id>` | Ghi nhận kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách dọn dẹp |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của nó.

## Chuẩn bị mà không làm ảnh hưởng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Việc cài đặt ứng dụng từ xa sử dụng một thư mục riêng biệt được định danh bởi phiên bản gói và digest của artifact. Cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Khi mở lại một bản công bố từ xa đã được chuẩn bị sẵn, hệ thống sẽ tái sử dụng các đường dẫn ứng dụng đã ghi nhận của nó (bao gồm cả `directory`/`treeSha256` chính và `requestDirectory`/`requestTreeSha256` của managed-handoff cộng với `installationDigest`) và xác thực đầy đủ thư mục, tài khoản và bản đồ cặp (pair map) **trước khi** giải nén hoặc chạm tới bất kỳ ứng dụng nào — từ chối mọi cặp đã thay đổi hoặc thư mục không khớp thay vì cấp phát thêm các thư mục xử lý xung đột UUID. Quá trình truyền tải, xác thực tệp lưu trữ hoặc kiểm tra đích thất bại sẽ giữ nguyên các tệp ứng dụng hiện có. Các bản phát hành đã kiểm tra (checked releases) không bao giờ cài đặt gói khi mới đến nơi. Đường dẫn gói phát triển cũ (legacy development bundle) tường minh có các bước kiểm tra cài đặt và engine riêng biệt; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm tra bị từ chối.

Biên lai cài đặt ghi lại SDK và payload ứng dụng không đổi, danh tính producer và consumer, đích thực thi chính xác và liên kết chủ sở hữu vật lý. Việc tái sử dụng biên lai của chủ sở hữu khác bị từ chối ngay cả khi các byte SDK của nó trùng khớp. Quá trình chuẩn bị không đánh giá module ứng dụng. Một mục đã cài đặt phải vượt qua kiểm tra biên lai trước khi thực hiện bootstrap introspection hoặc chạy script; một biên lai bị thiếu hoặc bị chỉnh sửa không thể âm thầm biến nó thành ứng dụng phát triển (development app).

Đối với mỗi node, tất cả các artifact được chọn phải cài đặt và migrate thành công trước khi công bố các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, sẽ không có ứng viên nào trên node đó được kích hoạt. Các lần migration thành công trước đó có thể đã được commit: đây không phải là một transaction trải dài trên nhiều cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình công bố bảo toàn định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành trong hợp đồng nâng cấp host tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử (atomic file replacement). Một bản chụp đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi công bố hoặc đăng ký thất bại. Quá trình công bố nhiều tệp có thể bị gián đoạn; bước kiểm tra tiền điều kiện (preflight) của nâng cấp host sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được rollback; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Build trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở revision A trong khi nhánh công bố của nó đã sẵn sàng cho revision B. Đối với một thao tác `xec update stack-auto`, hãy đặt đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ của nó và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác là hậu duệ của A. Ref theo dõi từ xa cục bộ (remote-tracking ref) và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | Chuỗi SHA-256 chữ thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Issuer sẽ build một bản chụp sạch từ tracking ref đã xác minh, giữ nguyên bản checkout đã đăng ký và các phụ thuộc của nó tại chỗ. Mọi thay đổi đối với một trong hai revision hoặc remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho các bước xem xét, chuẩn bị, kích hoạt và đối soát sau khi mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên lai của nó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để bám theo nhánh cục bộ. Đối với việc bàn giao backend (backend handoff), hãy xác minh riêng mọi [biên lai mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử chọn lọc, bản build trên issuer và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử chọn lọc:** xem trước các cổng kiểm thử (test gate) mà một bản build sẽ chạy tại một revision được ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (truyền `--test-scope <digest>` được trả về sẽ ràng buộc bản build với đúng tập lựa chọn đó; lưu ý rằng các shallow clone không có lịch sử `--test-base` không thể chứng minh được tập bị ảnh hưởng). Các dự án triển khai cổng chọn lọc sẽ cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact từ producer cũng có thể áp đặt `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Bản build trên issuer và gói registry ngoại tuyến:** ủy thác việc build bản phát hành cho một node issuer đã đăng ký bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (xác thực `--run-id` trước khi phân giải cơ sở kiểm thử, rút cạn toàn bộ luồng stdout trước khi xác thực biên lai build của issuer, và giữ lại không cấp `releaseBuild` bất cứ khi nào một bước từ xa kết thúc với `remoteOutcome === 'unconfirmed'`; hoặc kiểm tra kế hoạch build bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản build trên issuer Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp một bản sao (mirror) ngoại tuyến đã xác minh qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` gốc (native):**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  đối với các bản build web tĩnh lẫn `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) đối với các artifact gốc (native).
- **Áp dụng SDK đóng gói sẵn (vendored SDK) và chuẩn bị rollback:** đóng gói sẵn một revision Omnitron sạch bằng
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng nó qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một consumer stack sang bản phát hành SDK registry mới, hãy chuẩn bị bản chụp rollback của nó bằng
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  sau đó kiểm tra token đã chuẩn bị thu được bằng
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` và `--check` loại trừ lẫn nhau, và `--previous` yêu cầu phải có `--registry-artifacts`).

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn lỗi `ChunkLoadError` khi người dùng vẫn mở tab qua các đợt triển khai frontend, hãy giữ lại các tài nguyên đã băm (hashed assets) trước đó trong nhóm tài nguyên bất biến của host tại `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256 đầy đủ cho toàn bộ thư mục. Quá trình công bố sẽ từ chối các xung đột URL có byte khác nhau, ghi lại một manifest đang chờ bền vững để phục hồi sau sự cố, và trả về phản hồi `404` thực sự kèm `Cache-Control: no-store` cho các tài nguyên không tồn tại (không bao giờ trả về fallback HTML của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward` (theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)`, `publishLocalAssets` và `verifyLocalAssets` (`LocalAssetProof`) từ `@omnitron-dev/omnitron/operations`.

### Dàn dựng gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu dàn dựng (staging) trong lần giao Files **đầu tiên**. Từ một bản checkout controller đã build kèm chính sách ứng dụng đã được xem xét, hãy dừng ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động. Một bản chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển đổi `preserve` kiểm tra hạ tầng đang chạy cùng các cây nguồn và đích đã được xem xét. Thao tác quay lại (return) cũng kiểm tra thế hệ (generation) đã chọn.

Nếu bản phát hành thay đổi một module OpenResty hiện có, cả hai phía (peers) phải hỗ trợ `--stage-gateway-lua`. Hãy truyền cờ này cùng với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644` được phép thay đổi trong cây đã mount. Thư mục phải duy trì trạng thái mount chỉ đọc (read-only) trong cùng container gateway đó.

Trong thời gian dừng giữ lại (retained stop), phía nhận sẽ xác minh các byte đã mount, kiểm tra cấu hình và chỉ cho phép tải lại (reload) một lần sau khi xác thực. Nó phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình master. Cơ chế rào chắn bảo trì gateway sử dụng Redis Lua compare-and-set trên các khóa deploy và notice, đồng thời cả quá trình nâng cấp host lẫn triển khai ứng dụng đều xác minh `/` và `/api/main/health` (yêu cầu JSON `status: "online"` và từ chối fallback HTML của SPA) dưới cùng một thế hệ gateway và token thăm dò (probe token). Việc điều phối triển khai ứng dụng sử dụng `OmnitronProject.dispatchReviewedRelease` (ràng buộc bộ đếm lần thử của controller dùng một lần để một đợt điều phối bị gián đoạn có thể tiếp tục an toàn một lần, yêu cầu 3 lần quan sát khỏe mạnh mới cách nhau ít nhất 5 giây và xác minh `builder.sdk` cùng các handle của worker pool); các đợt triển khai Linux không cần giám sát (unattended) cũng có thể được điều khiển qua `pnpm exec xec update deploy <policy>`. Nếu thiếu phản hồi hoặc các worker bị trôi lệch, hãy giữ lại cả hai bản build, bản ghi dừng và nhật ký của phía nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại thao tác reload.

Nếu một lượt tải lên gateway trực tiếp bị từ chối trước khi công bố, CLI phía nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và bảo toàn nhật ký phía nhận mà không làm thay đổi bộ chọn đang hoạt động (live selector) hay các ứng dụng đang chạy. Cả controller lẫn CLI phía nhận đều có thể xem xét một lần thử lại chỉ dành cho phần tĩnh (static-only):

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hãy bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec sẽ khôi phục các đầu vào dàn dựng ban đầu từ nhật ký chuẩn bị. Bước xem xét xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên phía nhận, bộ chọn đang hoạt động và bằng chứng từ chối (giao thức 1 kiểm tra tệp tải lên bị từ chối duy nhất còn nguyên vẹn khớp kích thước tệp lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối có kiểu). Thao tác thử lại chỉ dàn dựng cây tĩnh mà không cài đặt lại ứng dụng, không chuyển bộ chọn hoặc reload gateway.

Đối với một stack cục bộ trên working-tree có giữ lại các container, xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các Git commit và các tệp đang mount trực tiếp. Sau khi khởi động nguội (cold boot) trên một stack cục bộ đã tắt không có bộ giám sát hạ tầng đang hoạt động, trước tiên hãy xem xét các container được giữ lại bằng `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này đánh dấu `coldGateway: true` và yêu cầu `--review <digest>` tường minh để ghi lại `retainedGatewaySha256`), sau đó chạy `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Việc xác nhận gateway nguội vẫn giữ các ứng dụng ở trạng thái dừng (`savedStart: null`, `launch: "separate-review-required"`) và không cấp phép khởi chạy, cập nhật SDK, sao lưu hay migrate cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến. Chọn một node ID hoặc `--local` và cung cấp `--request` cùng thông tin chủ sở hữu và danh mục nguồn đã ghim. Biên lai sẽ báo cáo các tệp đã thêm mới và đã tái sử dụng. Điều này giúp các chunk đã băm cũ vẫn khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh ẩn phía nhận chạy dưới tài khoản dịch vụ đã đăng ký với các bộ mô tả (descriptor) tệp lưu trữ riêng tư quyền `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và kiểm tra danh tính bộ mô tả trước khi công bố: `omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền phát và xác thực tệp lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản công bố đã được phê duyệt. Hãy chạy quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp host](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md).

Đối với các lần migration PostgreSQL bổ sung (additive) đòi hỏi dàn dựng một bản phát hành quay lại tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình migration registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL đã đăng ký (`xec migrate-release`), hãy xem [Migration PostgreSQL bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ nạp từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn bản phát hành cũ sẽ khiến bước kiểm tra tiền điều kiện thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của daemon được fork sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp Systemd bảo toàn ràng buộc runtime của unit đã ghi nhận. Các bước kiểm tra tình trạng riêng cho từng ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định dùng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một lần triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor có phạm vi được chỉ định rõ ràng khi nâng cấp máy chủ đang chạy các phần mềm khác.
