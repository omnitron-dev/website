---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Biên dịch từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên một stack và lưu giữ đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc biên dịch một artifact khỏi việc triển khai nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để biên dịch các ứng dụng của nó. Quá trình biên dịch chạy trong các bản sao (clone) sạch và lưu trữ các gate, artifact cũng như manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cấp cho build runner một reader riêng biệt. Xác minh các phiên bản đã ghim có sẵn trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong pnpm catalog của bạn và lockfile registry tương ứng. Với một checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ cho repository phía tiêu dùng. Hãy commit hook đó cùng với lockfile đã cập nhật. Dừng các ứng dụng đang chạy trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace phía tiêu dùng:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này biên dịch các gói đã chọn và xác minh độ phân giải vật lý của chúng trên các importer trong workspace. Một profile riêng tư nằm trong `.omnitron/dev-sdk` cung cấp các bản ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Hãy giữ lệnh tiếp tục chạy trong khi chỉnh sửa nền tảng. Lệnh sẽ theo dõi các thay đổi mã nguồn, chờ quá trình biên dịch thành công, rồi làm mới các ứng dụng trực tuyến bị ảnh hưởng có chính sách theo dõi đang bật trong stack cục bộ được chỉ định. Một frontend Vite có thể phục vụ các module đã biên dịch của những gói được chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt profile riêng lẻ. Tiếp tục lại bằng `omnitron sdk dev --stack dev`. Lựa chọn đã lưu sẽ được giữ nguyên, nhưng trình theo dõi là một tiến trình foreground: nó sẽ dừng khi lệnh đó kết thúc.

Việc thay đổi lựa chọn trước hết sẽ lưu giữ bản cài đặt dependency và các kết quả biên dịch hiện tại trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác các byte SDK trước đó mà không cần biên dịch lại hay phân giải dependency lần nữa. Hãy đặt cache trên một volume phát triển có đủ dung lượng cho số byte lưu giữ được báo cáo. Một lần biên dịch lại tường minh một lần hoặc một lần khởi động đã được duyệt cũng lưu giữ bản sao khôi phục khi lựa chọn đã ở trạng thái hoạt động. Một lần trúng cache của Turbo vẫn có thể thay thế các tệp trong thư mục đầu ra.

Đối với các cây `node_modules` từ `8 MiB` trở lên, các snapshot khôi phục dev và registry sử dụng **SDK recovery image format 1** — gồm hai tệp riêng tư (`data` dưới dạng luồng tuần tự và `index` ghi lại các mã băm SHA-256 theo từng trang, mã băm tệp, quyền truy cập, dấu thời gian, thư mục và symlink). Việc khôi phục các snapshot format-1 đòi hỏi một CLI hỗ trợ image format 1 (các snapshot thư mục trước đây vẫn có thể đọc được). `omnitron sdk dev --prepared` đọc đồng thời bản cài đặt đang hoạt động và recovery image, `preflightRuntimeRegistrySdks` kiểm tra trạng thái Git ngay từ đầu, xác minh đồng thời tối đa ba SDK root độc lập (`REGISTRY_PROJECT_CONCURRENCY = 3`) kèm việc kiểm tra lại liên kết đăng ký chéo giữa các peer mỗi khi hoàn tất và trước mỗi slot mới, chia sẻ bằng chứng archive đã phân tích mang tính tất định (`archiveScope`) giữa các trình đọc, và cho phép các lượt duyệt thư mục dài tự động mượn các worker thread đang rảnh tại ranh giới lượt chạy (còn lại `>= 128` mục) khi các lượt kiểm tra ngắn hơn kết thúc.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK nêu tên pha tiếp theo và hiển thị thời lượng của pha vừa hoàn thành cùng với tổng thời gian đã trôi qua. Pha inventory đo lường các tệp đã chọn. Pha retention sao chép chúng và kiểm tra các bản sao. Pha verification kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số lượng MiB được báo cáo bao gồm cả các dependency và đầu ra được sinh ra.

Việc đọc tệp, kiểm tra đầu vào, băm receipt, xác minh archive và các bản sao độc lập chạy với mức độ đồng thời có giới hạn (sao chép song song các cây anh em qua các làn dùng chung, băm trên worker-thread có thể hủy cho các cây không tầm thường, và ngân sách file descriptor dùng chung trong quá trình xác minh archive framework đã cài đặt). Các dòng tiến trình báo cáo số tệp thông thường, symbolic link và số MiB logic đã hoàn thành tối đa một lần mỗi 2 giây trong pha `retain` và một lần tại pha `verify` (tính theo byte logic bao gồm cả các ứng viên cache bị loại bỏ và các tệp được clone, không phải dung lượng đĩa vật lý). Bằng chứng ghi nhận nội dung, quyền truy cập và symbolic link theo thứ tự tất định. Nếu việc sao chép thất bại, toàn bộ các trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lượt ghi bị gián đoạn không thể xác định quyền sở hữu. Hãy dừng các tiến trình tiêu dùng mã nguồn trước khi khôi phục; hết thời gian chờ không phải là bằng chứng cho thấy trình ghi cũ đã dừng.

Đối với một stack trong working-tree đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng gần nhất của nó đã giữ lại hạ tầng. Lấy một bản duyệt khởi động mới trên trạng thái đã dừng đó, sau đó cung cấp digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

Watcher sẽ biên dịch SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ ứng dụng đầu tiên được xác nhận sẽ thiết lập các SDK receipt. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR của riêng chúng (`watch: false`) được báo cáo riêng. Thêm `--no-watch` để thực hiện một lần khởi động đã được duyệt duy nhất.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh. Thêm `--explain` để chạy chẩn đoán ngoại tuyến so sánh siêu dữ liệu registry cục bộ, revision/tree của checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (xác định các receipt macOS cũ hơn là `device-changed-without-uuid` — các receipt macOS mới gắn kết APFS volume UUID + inode để các lần mount lại vẫn có thể xác minh được, và `verifyPreparedRegistryInputs` hỗ trợ di trú khỏi các receipt dùng device-number cũ hơn) mà không cần liên hệ với execution owner (`admission: "not-checked"`). Thêm `--stack dev` để kiểm tra các receipt hiện có đối chiếu với các thế hệ hiện tại của owner, bao gồm các chuỗi cập nhật runtime `local-sync` đã được chấp nhận và được xác minh thông qua đường cơ sở `registrySdk` chỉ đọc được ghi nhận trong quá trình chuẩn bị runtime cục bộ đã được duyệt (vốn phân giải ranh giới `registeredPath` đã liên kết tới `root` vật lý của nó và không bao giờ làm thay đổi receipt cài đặt hay cấp quyền chọn/khôi phục SDK). Để xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn trong các `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận và không thay đổi mà không đụng chạm tới các stack khác, hãy chạy `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (hoặc `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`). Khi một checkout phía tiêu dùng có `scopedReview` đã được chấp nhận tiến tới một commit sạch, `xec update local-auto` cũng có thể xác minh một `stack-reattest` đã được chấp nhận độc lập trên cùng owner thông qua `omnitron --json sdk status --project-dir <root> --stack <stack>` trước khi chuẩn bị và một lần nữa trước khi kích hoạt. Các revision của repository phía tiêu dùng trong `sdk reattest` và các bước chuyển đổi SDK chấp nhận các Git object ID đầy đủ dạng chữ thường theo **SHA-1 (40 ký tự hex)** hoặc **SHA-256 (64 ký tự hex)** khớp với `--show-object-format=storage` — các mã băm viết tắt và tag bị từ chối, cả hai checkout trong một bước chuyển đổi hoặc một static review phải sử dụng cùng định dạng đối tượng của consumer, và các revision của framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) vẫn là SHA-1 40 ký tự. Khi kiểm tra các dự án cục bộ ngang hàng ghim một phiên bản pnpm khác trong quá trình chạy `sdk registry --prepare/--check/--review`, hãy đặt `OMNITRON_SDK_INSPECTION_PNPM` trỏ tới đường dẫn tuyệt đối của tệp thực thi pnpm. Trong một lần chuyển đổi registry có phạm vi **đầu tiên** (`omnitron sdk registry --previous-registry-artifacts --stack <name>` cùng `--prepare` hoặc `--prepared --start-stopped` và chưa có SDK launch receipt trước đó), bộ lập kế hoạch có thể lưu giữ một bản vá `@omnitron-dev/prism@<semver>` đã commit chính xác nằm trong `patches/<name>.patch` (Git blob thông thường `<= 1 MiB`, được tham chiếu bởi `pnpm-workspace.yaml` và được ghim bằng SHA-256 trong lockfile) để phục vụ rollback sau khi xác minh nghiêm ngặt trong bộ nhớ các thay thế văn bản LF chính xác trên tối đa 16 tệp `dist/**/*.js` / `dist/**/*.d.ts` (tổng cộng `<= 8 MiB`); bản vá đã xác minh xuất hiện dưới `plan.before.rollbackPatch` (được bao phủ bởi review digest), trong khi bản phát hành ứng viên phải chuyển sang một phiên bản `@omnitron-dev/prism` và framework commit khác mà **không có** bất kỳ bản vá `@omnitron-dev/*` nào. Xem [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md). Sau khi dừng các ứng dụng đang sử dụng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Hình thức phân phối của dự án | Quay lại từ chế độ phát triển | Xác minh |
| --- | --- | --- |
| Các gói npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và SHA-512 khớp với registry lockfile đã đóng băng. |
| Các archive SDK đã commit | `omnitron sdk vendored` | Các Git blob của archive, mã băm trong lockfile, các tệp gói đã cài đặt và các framework dependency bắc cầu đều khớp. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành dạng vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` và repository mã nguồn để tái lập. Bộ biên dịch kiểm tra các archive trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Biên dịch lại một artifact {#rebuilding-an-artifact}

Một bản build có mục tiêu phân giải các tên stack giống như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra trùng tên. Việc lựa chọn artifact, các chương trình di trú cơ sở dữ liệu và cấu hình tĩnh của gateway đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình biên dịch.

Đăng ký thư mục chứa cấu hình ecosystem. Bộ biên dịch clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất ngược lên tới thư mục gốc của repository. Thư mục chứa lockfile đó quản lý việc cài đặt dependency, các bản build workspace và các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` làm runtime dependency của mọi ứng dụng bootstrap. Trong quá trình đóng gói, bộ biên dịch phân giải điểm vào công khai của nó bên trong đồ thị ứng dụng đã cài đặt. Một Titan dependency chỉ được cung cấp bởi workspace cha sẽ thất bại ở bước kiểm tra này trước khi archive được ghi ra.

Biên dịch từ các commit dự án và commit framework sạch cùng với các lockfile đã kiểm nhập và trình quản lý gói đã ghim của chúng. Các commit dự án trên khắp các bản build, phân giải workspace, xem trước kiểm thử (`previewTests`), kiểm tra artifact, đánh giá khôi phục (`probeCommit`), đặt vị trí từ xa và các hộp thoại Console chấp nhận các Git OID đầy đủ dạng chữ thường theo **SHA-1 (40 ký tự hex)** hoặc **SHA-256 (64 ký tự hex)** (`isGitOid` được export từ `@omnitron-dev/omnitron/release-reading`), được thực thi với `--no-replace-objects`, kiểm tra bằng tuyệt đối giữa các commit (để một mã SHA-1 40 ký tự hex không thể khớp tiền tố với một commit SHA-256 64 ký tự hex), và định dạng đối tượng khớp nhau giữa `projectCommit` và `testBase`; các framework commit vẫn là SHA-1 40 ký tự. Dấu thời gian biên dịch trong một gói framework sạch là thời điểm commit; bản ghi phát hành ghi lại thời điểm quá trình biên dịch thực sự diễn ra. Một bản xuất mã nguồn không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` tính theo giây Unix nguyên cho dấu thời gian biên dịch. CI so sánh SHA-256 của hai archive được biên dịch và đóng gói độc lập và xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm archive bằng nhau xác định các byte được bàn giao giống nhau. Bản thân chúng không xác định một tiến trình đang chạy, hay chứng minh rằng các native dependency được biên dịch cho macOS sẽ chạy được trên Linux. Hãy sử dụng launch receipt và runtime tại nơi đích khi kiểm tra một stack.

### Chọn vùng lưu trữ bản build {#choose-build-storage}

Trình build gốc (native builder), danh mục bản phát hành (release catalog), kiểm tra artifact và dọn dẹp đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không thiết lập biến này, các bản phát hành sẽ nằm tại `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong môi trường của cả controller và CLI để lưu bản checkout mã nguồn, các dependency đã cài đặt cho bản build, log và artifact trên một ổ đĩa riêng biệt.

Trước tiên, hãy tạo các thư mục trên ổ đĩa build đã được mount. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Nếu ổ đĩa không khả dụng, thao tác sẽ thất bại; Omnitron không tự tạo đường dẫn mount thay thế hay quay về dùng ổ đĩa hệ thống. Kết quả build tạm thời sử dụng một thư mục riêng duy nhất bên dưới thư mục tạm gốc của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng đó; khi hoàn tất bình thường, thất bại hoặc bị hủy, thư mục này sẽ được xóa. Việc chấm dứt đột ngột tiến trình build có thể để lại dữ liệu tạm. Hãy giữ đường dẫn thư mục tạm gốc ngắn gọn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm.

Việc chọn vùng lưu trữ thuộc về máy chủ (host). Các ghi đè biến môi trường theo từng bản build không thể thay đổi các đường dẫn này. Việc đổi thư mục không tự động di chuyển danh mục hiện có: hãy bảo toàn các artifact và bản đăng ký của danh mục đó, đồng thời phối hợp mọi thao tác di dời với các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập này thông qua quy trình kích hoạt bình thường đã được rà soát.

### Kiểm định một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các dependency trong từng bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm đã được dự án ghim. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của bản checkout khác cũng sẽ dùng lại trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng lockfile khớp nhau không biến nó thành bản cài đặt của checkout hiện tại. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, hãy chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Dùng `--offline` khi cài đặt nếu kho lưu trữ đã chứa đầy đủ mọi gói cần thiết. Thiếu bất kỳ gói nào đồng nghĩa điều kiện tiên quyết không đạt. Giữ nguyên lockfile, các bước kiểm tra tính toàn vẹn của gói nén và danh sách build script được phép chạy. Chạy trực tiếp file thực thi kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh được rằng điểm vào thông thường của trình quản lý gói đã vượt qua. Các dependency gốc (native dependencies) phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện diện trong lần chạy đó. Đối với bản phát hành, hãy commit mã nguồn dự định và sử dụng trình build hiện có. Trình build tạo các bản clone mới, cài đặt từ lockfile đóng băng và ghi lại các gate cùng artifact đã khai báo. Đối với các gói nén framework được vendor sẵn, hãy cung cấp đầy đủ revision mã nguồn của chúng cùng một kho lưu trữ cục bộ chứa revision đó; trình build sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi lệnh `pnpm run build` mà framework đã khai báo, bao gồm mọi bước sinh mã/khai báo phụ trợ, đồng thời tắt việc đọc cache của Turbo. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã băm SHA-512 của mọi gói nén đã commit trước khi chạy bước cài đặt ứng dụng hoặc các gate. Kho lưu trữ Git cục bộ là nguồn được hỗ trợ và không yêu cầu phải push lên remote.

Các bản build gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK cũ từ lịch sử, hãy giữ các công cụ build mà revision đó yêu cầu trên `PATH` của trình build cô lập. Nếu các build script của nó gọi `npx`, hãy bao gồm cả npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản build đã khai báo của gói trong cùng image, với cùng `PATH` và chính sách mạng, trước khi kiểm định toàn bộ bản phát hành. Biên nhận (receipt) của bản build đầy đủ sẽ định danh các artifact thu được.

Một thư mục controller cô lập giúp tách biệt các bản đăng ký kiểm định và kết quả đầu ra khỏi registry của controller đang chạy. Hãy tạo một thư mục mới cho lần thử, giữ daemon của nó ở trạng thái dừng, và dùng cùng thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có (phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng cả hai. Trường tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ tên các gate đã khai báo trong `omnitron.release.gates` tới giới hạn thời gian tính bằng số phút nguyên (`1..1440`, mặc định `120` phút, được ghi trong từng `GateOutcome.timeoutMs`). Trình build xác minh tên gate trong `package.json`, thời gian chờ, đầu vào Git `omnitronEsbuildRecovery` cùng nội dung script — cũng như sự hiện diện/loại tệp của `scripts/gates.mjs` — đối chiếu với commit Git đã ghim sau khi cài đặt và trước **mỗi** gate script để các lifecycle hook không thể thay đổi chính sách gate sau khi checkout. Nếu không có cả hai, manifest sẽ ghi nhận `not-run`; một artifact tự thân không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` chỉ cô lập trạng thái của controller, không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng các thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra sẽ bảo toàn đồ thị phụ thuộc production được cài đặt
từ lockfile đóng băng của nó. Cơ chế tái sử dụng bản dựng băm các quy tắc pnpm
override có hiệu lực, thứ tự của chúng và nội dung các archive override cục bộ.
Do đó, các tệp được định danh theo phiên bản, alias, bộ chọn theo gói cha và các
thao tác loại bỏ dependency đều tham gia vào cùng một danh tính bản dựng mà không
bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của
archive tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; còn một bản
checkout giống hệt tại đường dẫn tạm thời khác thì không. Các archive override cục
bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Một gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng override
được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm chỉ nhắm vào phụ
thuộc con trực tiếp, trong khi nested override của npm còn ảnh hưởng đến các
nhánh con cháu sâu hơn. Omnitron từ chối chuyển đổi không được hỗ trợ thay vì mở
rộng phạm vi tác động của nó. Các archive cục bộ được định danh theo phiên bản
cũng yêu cầu đường dẫn bản phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Lệnh này đóng gói đồ thị đã cài đặt được xác minh cho đích đã chọn. Nó không nới
lỏng các bước kiểm tra tiếp nhận mã nguồn, lockfile, archive hay runtime. Xem
tài liệu gốc về
[ngữ nghĩa pnpm override](https://pnpm.io/settings/dependency-resolution#overrides)
và [ngữ nghĩa npm bundle override](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin nguồn gốc bản dựng công khai trong CLI,
Console và các manifest đã xuất. Hãy sử dụng Git credential helper hoặc SSH agent
để xác thực. Các bản dựng phát hành từ chối những remote URL chứa thông tin người
dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi clone hay ghi nhận
các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ
vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng sẽ được báo cáo là
**invalid manifest** kèm theo lý do từ chối an toàn; nó không được hiển thị như
một bản dựng chưa hoàn thành. Danh mục sẽ giữ lại không công bố siêu dữ liệu thô
của nó, bao gồm cả các producer manifest được nhúng bên trong. Kiểm tra tiếp
nhận xác minh cùng các danh tính đó mà không làm thay đổi các byte đã ghim của
chúng. Hãy khôi phục manifest gốc đã được xác minh hoặc tạo bản phát hành mới
với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ
làm mất hiệu lực digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng trên controller từ CLI hoặc mục **Releases → Build** trong Console. Cả hai đều gửi đến cùng một dịch vụ Netron. ID tác vụ trả về định danh công việc trên tất cả các client. Việc đóng client vẫn giữ tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, build slot và khả năng hỗ trợ xuất bản. Hộp thoại dựng trên Console đọc cùng các khả năng này và tương thích với các controller cũ hơn chỉ có một builder độc quyền. Các dự án khác nhau có thể dựng đồng thời. Yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Theo mặc định, controller khởi chạy tối đa hai bản dựng, hoặc một bản dựng trên builder đơn CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance sao cho phù hợp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Việc hủy một tác vụ đang trong hàng đợi sẽ loại bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, log, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang chờ trong hàng đợi và đang chạy xuất hiện trong chế độ xem **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên khắp các dự án. Operator có thể hủy một tác vụ. Viewer có thể kiểm tra tiến độ của nó. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn thành được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại tác vụ đó.

#### Triển khai bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Hãy dựng trên máy khớp với môi trường thực thi đích, bao gồm tệp thực thi Node, ABI và libc. Điểm vào chạy trực tiếp `release build` hỗ trợ các CI builder tách biệt không có controller đang hoạt động. Một kho lưu trữ phát hành tương thích S3 dùng chung đã cấu hình sẽ chuyển tiếp các bản phát hành đạt chuẩn giữa builder và controller. Chỉ mục được xuất bản sau khi toàn bộ các byte đã được tải lên đầy đủ. Các trình ghi hiện tại định địa chỉ từng payload theo SHA-256 và commit chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời với những bản dựng khác nhau dưới cùng một ID không thể ghi đè payload đã thắng. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất với chỉ mục hiện tại. Các trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller xuất bản hoặc kéo dữ liệu từ kho lưu trữ dùng chung trước khi bật chế độ ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ ở định dạng 1. Việc cập nhật nội dung của nó hoặc thực hiện sửa chữa sẽ xuất bản một snapshot định dạng 2 đã xác minh. Các ứng dụng đã cài đặt sẵn sẽ sử dụng lựa chọn cục bộ của chúng. Endpoint S3 phải hỗ trợ conditional PUT và strong ETag.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo một đích lưu trữ đã được cấu hình. Cả hai client gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm tra đều đạt và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra tác vụ và dùng `release push <id>` để đối soát bản dựng đã hoàn tất. Một builder tách biệt vẫn có thể chạy bản dựng trực tiếp và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID phát hành chính xác. Bước kiểm tra ban đầu là chỉ đọc. **Fetch and verify** chuyển bản phát hành còn thiếu vào danh mục của controller và lặp lại bước kiểm tra tiếp nhận đích. Quá trình chuẩn bị cũng dàn dựng sẵn các archive đã cài đặt cho một stack cục bộ. Các operator trên những stack khác nhau yêu cầu cùng một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn chỉnh sẽ được giữ nguyên để điều tra. Lệnh `stack start --release` tường minh có thể tự tải về từ kho lưu trữ đã cấu hình. Cơ chế tự động khôi phục chạy lại sử dụng lựa chọn đã được cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp diễn. Một lượt truyền tải hoàn tất hay một luồng tiến độ không khả dụng không đồng nghĩa với việc quá trình khởi chạy đã ổn định hoàn toàn. Sau khi triển khai, hãy kiểm tra các biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Việc khôi phục sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu lưu trữ bền vững.

Build slot và deployment lease bảo vệ các tài nguyên khác nhau. Trên các node tách rời, các dự án triển khai độc lập. Các đợt triển khai bất biến chờ tối đa năm phút cho một tiến trình ghi đã xác định trên node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 báo cáo xung đột ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm giữ và stack đang nắm giữ nó. Các node khác đã thu nhận được sẽ được giải phóng trong lúc chờ. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết cần được kiểm tra. Tất cả các node đích phải kết nối được để thu nhận lease của chúng cho một đợt triển khai bất biến.

Tài liệu thiết kế control-plane mô tả ranh giới quyền sở hữu và các kịch bản lỗi đối với các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi nhận gói Git sở hữu nó trong
`artifacts[].packageSource`. Ánh xạ `migrations` xác định các tệp migration
được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo
tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục khai báo ghi nhận đường dẫn mã nguồn, Git blob và SHA-256, cộng thêm
đường dẫn đã biên dịch và SHA-256 từ closure đóng gói thực tế. Builder sử dụng
cùng quyền sở hữu cơ sở dữ liệu và các ghi đè stack như khi triển khai. Với
`--for <stack>`, nó ghi nhận các khai báo của stack đó. Khi không có stack được
chọn, nó kết hợp các stack đã cấu hình và từ chối các ràng buộc xung đột. Nó xác
minh các tệp vật lý và các byte mã nguồn đã commit mà không thực thi mã ứng dụng
hay mã migration.

Nguồn gốc chương trình không chứng minh được các migration nào đã chạy trong cơ
sở dữ liệu, cũng như không kiểm kê mọi tệp mã nguồn được import. Một registry có
thể thay đổi khi thêm migration; dấu vân tay của nó tách biệt với ánh xạ tệp
migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh
phần thân các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được
nhập vào giữ nguyên bản ghi của bên tạo. Việc thiếu bản ghi trong một artifact cũ
hơn mang nghĩa **unknown**, và một ánh xạ tệp migration trống không chứng minh
rằng không có chương trình migration nào.

### Kiểm tra một archive mà không chạy nó {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ
cần kiểm tra các module đã biên dịch, tệp nhị phân gốc hoặc tài nguyên tĩnh
ngoại tuyến:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được rà soát, độc lập
với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo và đích
ban đầu của nó, closure đã xác minh, cùng kích thước và SHA-256 của từng tệp
được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng cơ chế tải bản phát hành, giải nén có giới hạn và
xác minh toàn bộ closure. Nó chấp nhận đích khác với máy kiểm tra và không bao
giờ import mã ứng dụng, khởi chạy tiến trình sở hữu hoặc ghi nhận cài đặt. Các
tệp được yêu cầu phải là thành phần thông thường vật lý. Quá trình băm được thực
hiện theo luồng; `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB
mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm vào khởi chạy. Các bản sao
nháp riêng tư sẽ bị xóa dù thành công hay thất bại. Các giới hạn tài nguyên hiện
có của trình xác minh toàn cây vẫn được áp dụng.

Thao tác này chứng minh tính toàn vẹn đối chiếu với manifest tin cậy, chứ không
chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng
hay tính an toàn của migration. Một archive cũ không ghi nhận điểm khởi chạy đã
biên dịch, closure hoặc đích sẽ bị từ chối. Trình tải dùng chung xác minh tất cả
các archive trong bản phát hành đã chọn, vì vậy một artifact anh em bị thiếu
hoặc hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một archive ứng dụng đã được kiểm chứng chứa mã đã biên dịch, các dependency production, các gói optional đã cài đặt và các peer đã phân giải. Hãy build nó với hệ điều hành, kiến trúc, binary Node và libc mục tiêu. `omnitron release show <release>` và **Releases → Built with** hiển thị mục tiêu này. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng bao gồm digest của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bootstrap adapter của chính nó. Việc cài đặt cục bộ và từ xa đều giữ nguyên đồ thị dependency đã đóng gói trong archive: các byte gói, peer, optional dependency và định danh module vẫn là những gì đã được bản build chấp thuận. Một owner được cập nhật độc lập sẽ cung cấp cơ chế giám sát tiến trình và chính xác tệp thực thi Node đó; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của owner là các định danh tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng một quy trình giải nén archive có giới hạn và xác minh tính khép kín. Trước khi thực thi, chúng xác minh digest và kích thước archive, launch entry đã biên dịch, đồ thị gói private, toàn bộ payload, mục tiêu và các tùy chọn Node được phép. Quá trình phân phối đã kiểm chứng chạy ngoại tuyến, không cài đặt dependency hay liên kết lại đồ thị. Bất kỳ sự không khớp nào đều làm thao tác bị từ chối kèm theo nguyên nhân; hãy build lại cho mục tiêu yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một archive đã cài đặt.

Quá trình chấp thuận từ xa và phân phối đã kiểm chứng đều sử dụng cùng một probe của native owner đã được xác thực. Probe này xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime được niêm phong và giao thức thực thi thường trú private Netron phiên bản 1. Probe đo đạc mục tiêu bằng chính tệp thực thi Node thực tế của owner, độc lập với controller và shell đăng nhập SSH. Quá trình chấp thuận so sánh nền tảng, kiến trúc, phiên bản Node, native ABI, SHA-256 của tệp thực thi và libc với thông tin bên tạo ra từng artifact. Một commit framework trùng khớp không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp bộ giải nén từ runtime đã được chứng thực của nó; owner cung cấp binding thực thi. Owner ID, PID và controller epoch được kiểm tra trước khi phân phối, đăng ký và khởi chạy. Một giao thức không xác định, daemon bị ghép cặp hoặc grant đã thay đổi sẽ khiến thao tác bị từ chối. Các bước kiểm tra này duy trì nguyên vẹn các yêu cầu hiện có về vai trò và cô lập bên nhận; chúng không phải là một giao dịch xuyên suốt giữa các node. Một owner cũ hơn vẫn có thể chạy SDK tương thích riêng của ứng dụng mà không cần yêu cầu các khả năng launch-receipt mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá trị được ghi trong archive. Các đường dẫn module bổ sung, loader và preload không thể được chứng thực. Quá trình xác minh bootstrap của release kiểm tra các cây Git theo từng lô có giới hạn, quá trình xác minh ứng dụng đóng băng tính toán `treeSha256` trong một lượt duy nhất (và các lần khởi chạy cổ điển bỏ qua bước xác minh tiền nội suy dư thừa), còn sau khi khởi chạy, owner sẽ xác minh entry point của ứng dụng, runtime và cây tệp đã cài đặt. Launch receipt cho phép CLI và Console phân biệt lịch sử phân phối với release mà tiến trình thực sự đang chạy.

### Diễn giải một lần khởi chạy từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Node tiếp nhận đã khởi chạy ứng dụng hay chưa? Controller có thể xác nhận release nào đang chạy không? Hãy kiểm tra launch receipt của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng hoạt động của ứng dụng trước khi lặp lại thao tác khởi chạy.

Controller có thể đọc chẩn đoán có phạm vi của bên nhận sau khi phản hồi SSH bị mất. Cơ chế này phân biệt giữa kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi chạy một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn được giữ lại trên node tiếp nhận.

Quá trình cấp phát có thể chờ tối đa hai phút khi các kiểm tra duy nhất chưa hoàn tất là những Docker health probe đầu tiên. Nó kiểm tra cùng các định danh container đó và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi thư mục làm việc của lập trình viên. Release được chọn của stack xác định archive và manifest dùng cho các lần khởi chạy trong tương lai. Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc, môi trường, vị trí dữ liệu và hạ tầng của stack. Một stack chưa từng chọn release nào sẽ tiếp tục khởi chạy từ cây làm việc của nó.

Quá trình chấp thuận so sánh các đầu vào nguồn của cấu hình với commit của release. Các lệnh import tương đối có thể trỏ tới các cấu hình anh em hoặc tệp dùng chung ở bất kỳ đâu trong cùng repository; các tệp đó và các thư mục cấu hình đi kèm đều tham gia vào quá trình kiểm tra. Một liên kết tượng trưng được sử dụng và đích đã phân giải của nó đều cùng tham gia: việc chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte hiện tại giống hệt nhau. Mọi liên kết được sử dụng phải được theo dõi, bao gồm cả các liên kết trong đường dẫn thư mục; đích đã phân giải của nó phải nằm trong cùng repository và không thể là một đầu vào nguồn bị bỏ qua. Các quy tắc tương tự cũng áp dụng cho các liên kết được dùng bởi các tệp cấu hình đi kèm. Các liên kết không được theo dõi hoặc thoát ra ngoài phạm vi, các đích bị bỏ qua, mã được import từ bên ngoài repository và mã nguồn nằm trong Git submodule không có binding được xác minh riêng đều bị từ chối chấp thuận.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập các tệp được kiểm tra. Các tệp runtime thông thường bị bỏ qua, chẳng hạn như các secret cục bộ trên máy được cấu hình đọc một cách tường minh, vẫn là các đầu vào runtime mà byte của chúng không được xác minh đối chiếu với commit của release. Ngoại lệ này không làm cho mã được import bị bỏ qua hoặc đích bị bỏ qua của một symlink đang dùng trở nên hợp lệ để chấp thuận. Một source receipt không chứng thực mọi tệp bên ngoài hoặc dịch vụ mà mã cấu hình tin cậy có thể đọc.

1. Build release của dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng cần một entry đã đóng gói và một đồ thị dependency production hoàn chỉnh. Các ứng dụng bootstrap phải tự phân giải adapter Titan và Omnitron tương thích của riêng chúng. Theo mặc định, bootstrap đã đóng gói là `dist/bootstrap.js`. Đặt `releaseEntry` của ứng dụng để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị sẽ xác minh các archive và đưa chúng vào vùng đệm trong một thư mục private.
   Bước này có thể chạy trong khi stack đang phục vụ lưu lượng. Một lần chuẩn bị thành công có thể
   báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp
   đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn sử dụng mã trước đó.
   Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"`
   có nghĩa là controller cần các khai báo từ ứng viên cụ thể này trước khi
   có thể rà soát việc bảo toàn. Quản trị viên chạy
   `omnitron topology refresh <project> <stack> --release <release>` trong khi
   bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập theo từng ứng dụng.
   Kiểm tra lại trạng thái chấp thuận và chạy `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` để rà soát các tài nguyên thực tế trước khi
   lên lịch dừng. Một vị trí triển khai yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các
   container khác của stack tiếp tục chạy, hãy rà soát
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó
   thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các ứng dụng,
   tắt tính năng tự động tiếp tục và bảo toàn quyền sở hữu hạ tầng cũng như
   release đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ
   `--keep-infrastructure` khi kế hoạch đã rà soát bao gồm việc gỡ bỏ container.
   Giữ sẵn release trước đó hoặc cây làm việc để phục vụ khôi phục.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   trạng thái sẵn sàng của ứng dụng và các kiểm tra tình trạng đặc thù theo nguồn. Một lần khởi chạy thông thường
   tiếp theo, bao gồm cả khôi phục controller, sẽ chọn cùng một manifest. Các lần tải lại
   dự án bảo toàn mục release vật lý.

Controller lưu trữ ID đã chọn và SHA-256 của manifest trong SQLite. Owner giữ các ứng dụng ở trạng thái bị cô lập trong khi định nghĩa của chúng thay đổi. Nếu owner làm mất một xác nhận trong quá trình chuyển đổi, hãy kiểm tra stack trước khi ban hành lệnh khởi chạy tường minh để hoàn tất thao tác. Nội dung release bị thay đổi hoặc bị thiếu sẽ chặn việc khởi chạy.

Trước khi kiểm thử khả năng khôi phục sự cố controller, hãy kiểm tra xem `execution.recovery.status` có là `ready` cho thế hệ mới hay không. Việc dừng hoặc khởi chạy một ứng dụng sẽ làm mất hiệu lực của chứng chỉ trước đó. Một sự cố xảy ra trước chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của mình còn supervisor thì chờ đối chiếu. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để quay lui, hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng lệnh khởi chạy đó với release ID trước đó. Nếu nguồn gốc ban đầu là cây làm việc, hãy dùng `omnitron stack start <project> <stack> --working-tree`. Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các migration cơ sở dữ liệu, thao tác ghi từ bên ngoài và các sự kiện đến trong thời gian ngừng hoạt động cần có kế hoạch tương thích và khôi phục riêng. Việc quay lui mã nguồn không khôi phục dữ liệu đó.

Một bản ghim cục bộ yêu cầu một execution owner độc lập đang kết nối trên macOS hoặc Linux và digest của tệp thực thi Node được ghi lại tại thời điểm build. Một phân bổ thuộc sở hữu của controller khác sẽ lấy release từ controller đó. Một gateway cục bộ đang phục vụ thư mục tĩnh của cây làm việc có thể thay đổi không thể sử dụng lựa chọn release này. Một ứng dụng phụ thuộc vào script hoặc symlink nằm ngoài archive phải đóng gói dependency đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Sử dụng cùng quy trình chuẩn bị release, dừng đã rà soát và khởi chạy tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển chưa được ghim sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và phần chấp thuận release của Console cho biết những đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi release được chọn thay đổi.

1. Giữ lại cấu hình, release trước đó và kế hoạch khôi phục dữ liệu. Chuẩn bị
   cấu hình và release mới, bao gồm các producer archive hoàn chỉnh cho bất kỳ
   ứng dụng nào được import. Chỉ riêng hash của script ở một worker dùng chung không ghim được
   SDK mà nó import.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại
   của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình mục tiêu. Dùng
   `--keep-infrastructure` khi cơ sở dữ liệu và các container khác của nó phải được giữ nguyên.
3. Khởi chạy release mới một cách tường minh. Owner xác minh chính xác các thế hệ
   đã dừng, hủy bỏ các trình theo dõi nguồn lỗi thời, cập nhật các định nghĩa được giữ lại
   và loại bỏ các đăng ký nằm ngoài đồ thị mục tiêu. Sau đó nó chấp thuận quá trình khởi động
   theo thứ tự phụ thuộc như bình thường. Nhật ký, artifact và hạ tầng được bảo toàn.
4. Xác minh release quan sát được và tình trạng hoạt động của từng ứng dụng. Sau khi controller
   bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh lệnh khởi chạy
   đã chọn. Quá trình khôi phục nguội đọc cùng lựa chọn trong SQLite. Quá trình khởi động máy và tự động tiếp tục
   không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để quay lui, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn một cách tường minh release trước đó của nó. Các đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ những artifact được niêm phong ban đầu đó. Một kế hoạch cũ lỗi thời, tiến trình chưa xác nhận đã thoát, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; điều đó không được coi là một lần gỡ bỏ thành công.

Đối với các mở rộng đơn ứng dụng có thể đảo ngược trên một bên nhận có công bố `stoppedStackReconciliation`, `omnitron stack check-release` và `omnitron stack start` chấp nhận `--infrastructure preserve --add-application <name>` (cho một ứng dụng độc lập không có phụ thuộc khởi động hay migration) và `--return-expansion <digest>` (kèm `--deployment-review`) để quay lại một cách sạch sẽ.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer được niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng đã rà soát đối với tất cả các ứng dụng thuộc về stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn theo từng ứng dụng một cách bền vững ở mức công khai, và cũng không khiến việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ working tree đã đăng ký hoặc từ một bản phát hành được chọn.
Một host cục bộ, một bản checkout dự án được dùng làm `cwd` và `watch: true` không đồng nghĩa rằng mã nguồn đang chạy đến từ bản checkout đó. Hãy kiểm tra định danh bản phát hành quan sát được và điểm vào (entry point) của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**.
`stack start --working-tree` thay đổi các lần khởi chạy sau cho tất cả ứng dụng của stack và yêu cầu dừng stack đó sau khi đã xem xét. `project reread` vẫn giữ nguyên bản phát hành được chọn. Hiện tại chưa có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã working-tree và mã của bản phát hành. Không tự ý thay thế payload đã cài đặt hoặc định nghĩa lại riêng lẻ một entry của owner để mô phỏng cơ chế này: làm vậy sẽ bỏ qua quá trình chọn lọc và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững ở cả bước khởi động, đọc lại (reread) và chẩn đoán, cùng với quá trình chuyển đổi owner giới hạn trong phạm vi các ứng dụng được chọn. Quá trình này phải bảo toàn định danh của các tiến trình khác, tồn tại được qua sự cố gián đoạn controller và giữ lại nguồn trước đó để rollback. Cho đến khi hợp đồng này được triển khai và thẩm định đạt chuẩn, một stack chứa các dịch vụ khoa học dùng chung hoặc dịch vụ production không được chuyển sang chế độ phát triển chỉ để sửa lỗi frontend.

### Sử dụng ứng dụng từ một dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được build độc lập.
Bản phát hành producer phải tồn tại sẵn trong kho lưu trữ bản phát hành của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng giá trị digest này tại **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các cổng kiểm duyệt (gate) của producer, kích thước và digest của tệp lưu trữ (archive), điểm vào đã đóng băng (frozen entry), nguồn gói và đích thực thi. Một tệp lưu trữ cũ không có các bản ghi đó sẽ không thể nhập vào. Bí danh (alias) của consumer chỉ đổi tên ứng dụng trong stack của nó; nó không build lại tệp lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer và tệp lưu trữ của nó, nên vẫn hoàn toàn độc lập ngay cả khi bản phát hành producer riêng lẻ bị xóa khỏi kho sau này. Các lượt nhập lồng nhau bảo toàn mọi tham chiếu producer cùng các kết quả cổng kiểm duyệt độc lập của chúng.

Trong **Releases → Artifacts**, mở rộng nguồn của một ứng dụng để xem kho mã nguồn và commit của producer, commit SDK, đích thực thi và chuỗi manifest. Đầu ra dạng văn bản và JSON của CLI hiển thị cùng thông tin nguồn gốc theo từng ứng dụng này. Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các đầu vào build đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng cài đặt bản phát hành **cục bộ** đã xác minh. Chuẩn bị và chọn bản phát hành consumer như mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phần phụ thuộc riêng của nó phải nằm bên trong tệp lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một giá trị `cwd` tường minh có thể trỏ đến dữ liệu có thể thay đổi ở bên ngoài, nhưng không được đưa lại mã runtime hay các phần phụ thuộc từ một bản checkout phát triển. Một mục `releaseFrom` cũng không thể đồng thời ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật watcher.

Quá trình chuẩn bị xác minh mã nguồn mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết (topology) vẫn chưa được biết cho đến khi khai báo của ứng dụng có sẵn thông qua vòng đời ứng dụng thông thường; một lượt nhập chưa phân giải được sẽ được báo cáo rõ ràng. Khi thay thế một bản phát hành được chọn, các bước kiểm tra migration sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu nguồn gốc trước đó hoặc thay đổi các migration đã áp dụng sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được nhập sẽ bị từ chối trước khi thực hiện thay đổi cấp phát (provisioning) hoặc đăng ký. Nó đòi hỏi các khai báo triển khai do producer thu thập và một owner từ xa tương thích; một lượt nhập cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy (launch receipt). Bản phát hành được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào trong số đó được trình bày như một định danh tiến trình hiện tại đã xác nhận.

### Gắn artifact của bản phát hành vào một dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong một artifact ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không nên khởi chạy tiến trình web nào. Trình build bản phát hành sẽ đưa vào artifact được tham chiếu, kiểm tra khai báo gắn kết (mount) và ghi lại mọi chương trình migration đã khai báo. Việc build bản phát hành consumer đầu tiên không yêu cầu phải có stack đang chạy hoặc bản cài đặt consumer hiện có nào.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron xác minh payload đã cài đặt và gắn thư mục của nó ở chế độ chỉ đọc tại `target`. Phần chẩn đoán stack trong CLI và Console nêu tên ứng dụng, dịch vụ và đích (target) vẫn đang chờ được chọn. Cấu trúc liên kết (topology) có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để liên kết đầu ra bền vững của nó với các byte đã được chấp nhận cho lần khởi chạy. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider khởi tạo. Điều này không thêm phần phụ thuộc vào Omnitron cho chính Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt riêng tư. | Ghi lại định danh producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo không rõ nguồn gốc hoặc từ chối thao tác yêu cầu thông tin đó. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra lỗi `RuntimeOriginVerificationError`. Những lỗi này không bao giờ trở thành một ngữ cảnh `unavailable`. Các tiến trình con bootstrap đã xác minh phải nạp các mô-đun đã biên dịch từ cùng bản cài đặt đã được kiểm tra đó. Quá trình phát triển trên working-tree vẫn giữ đường dẫn nạp thông thường của nó.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập giữ nguyên bản phát hành, manifest, tệp lưu trữ, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng biệt bản phát hành được chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành được chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer sẽ không bị nhầm lẫn thành các bản triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu của chúng.
Các lượt nhập từ xa vẫn chịu các hạn chế triển khai đã mô tả ở trên.

`ownerAttestation` được đặt tường minh là `null`: việc xác minh payload khi khởi động không phải là biên nhận khởi chạy của process-owner hay quá trình xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi định danh khởi chạy của nó vẫn không được báo cáo. SDK ứng dụng không thể bổ sung các khả năng của owner không được hỗ trợ.

Đối với một tập lệnh (script) đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Thao tác này xác minh điểm vào thực tế của tập lệnh; các biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế cho việc này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần nhập các API hệ thống tệp hoặc tiến trình. Việc phân tích cú pháp (parsing) xác thực sáu trường định danh; nó không chấp nhận (admit) artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với bộ thu thập dữ liệu, hãy commit một phiên thu nạp (ingestion session) cùng với ngữ cảnh này trước khi mở một luồng (stream) bên ngoài, và bảo toàn định danh phiên đó xuyên suốt quá trình xử lý phía sau (downstream). Không gắn nhãn lại các hàng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime hiện tại của bộ tổng hợp (aggregator). Giữ cho các bằng chứng lịch sử bị thiếu được thể hiện một cách tường minh.

### Đóng gói bản phát hành đặc thù theo dự án {#package-a-project-specific-release}

Sử dụng điểm vào không giao diện (headless) `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest đã ký hoặc các artifact native của riêng mình. Đưa các tệp đã phê duyệt vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi tệp lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn các bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ bản phát hành hiện có khi hai trình build hoàn thành cùng một lúc.

## Xây dựng và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của nó. Commit dự án được chọn sẽ quyết định cách bộ điều khiển lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer.
  Bộ điều khiển phân giải cấu hình registry của dự án, kiểm tra các tệp lưu trữ
  gốc so với mã băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng
  và kiểm tra các tệp gói đã cài đặt. Không cần một bản checkout Omnitron nằm
  cạnh. Các tệp lưu trữ phải chứa `gitHead` đầy đủ; những gói cũ hơn không có bằng
  chứng đó không thể xác định được commit framework của chúng. Thông tin xác thực
  registry thuộc về cấu hình trình quản lý gói, không phải manifest bản phát hành.
- **Tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball
  framework cục bộ trong Git. Cung cấp commit nguồn chính xác bằng
  `--omni-commit <sha>`. Trình tạo bản phát hành sẽ tự xây dựng độc lập commit đó
  từ nguồn đã chọn, so sánh nội dung gói với các tệp lưu trữ, kiểm tra mã băm
  SHA-512 trong lockfile của chúng và xác minh các tệp gói đã cài đặt. Không bắt
  buộc nhà cung cấp dịch vụ lưu trữ hay tên nhánh nào. Một manifest do dự án sử
  dụng tự viết không thể tự nó xác thực nguồn gốc của gói.
- **Checkout được liên kết.** Để phát triển framework, hãy trỏ các liên kết
  workspace tới một bản checkout Omnitron duy nhất. Bộ điều khiển xây dựng các
  gói được liên kết từ bản sao chép sạch của nó. Việc trộn lẫn các gói framework
  được liên kết và từ registry sẽ làm bản dựng thất bại.

### Đọc kết quả bản dựng {#read-the-build-result}

Một manifest được lưu giữ có nghĩa là quá trình đóng gói đã hoàn tất; điều đó
không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và Console
diễn giải cùng một kết quả cổng kiểm tra và tạo phẩm đã ghi nhận.
`release build` chỉ thoát với mã **0** khi mọi bước kiểm tra được ghi nhận đều
đạt và không có tạo phẩm nào thất bại, **1** khi có một bước kiểm tra hoặc tạo
phẩm thất bại, và **2** khi các bước kiểm tra bị thiếu hoặc chưa hoàn tất (bao
gồm `--skip-gates`, hết thời gian chờ và các bước kiểm tra bị dừng cưỡng bức).
Lỗi thất bại được ưu tiên hơn các bước kiểm tra chưa hoàn tất. Tín hiệu hệ thống
và các ngoại lệ dựng sớm hơn vẫn giữ nguyên mã thoát khác 0 thông thường của chúng.

Console đánh dấu bản dựng không thành công là thất bại, hiển thị lý do cụ thể
của cổng kiểm tra hoặc tạo phẩm, đồng thời lưu giữ ID bản phát hành, manifest,
nhật ký và từng kết quả riêng lẻ để chẩn đoán. Việc kiểm tra bản dựng thành
công không cấp phép triển khai: quá trình tiếp nhận theo đích đến, nguồn,
runtime, vai trò và vòng đời vẫn tiếp tục chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và mức độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng
Git thay vì API của nhà cung cấp dịch vụ lưu trữ để kiểm tra lịch sử mã nguồn.
GitHub, GitLab, máy chủ riêng, bản sao và kho lưu trữ cục bộ đều dùng chung một
giao ước. Kho lưu trữ của gói chính thức là giá trị mặc định do siêu dữ liệu
của nó cung cấp, không phải yêu cầu bắt buộc của nền tảng.

Đặt các cấu hình mặc định của dự án bên cạnh các cổng kiểm tra phát hành hiện
có trong tệp `package.json` của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: dạng đầy đủ
`refs/heads/...` yêu cầu commit chính xác phải thuộc nhánh đó; dạng đầy đủ
`refs/tags/...` yêu cầu nó phải khớp với thẻ đó. Bỏ qua trường này không ngầm
định là `main`. Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân
theo một thứ tự duy nhất: giá trị ghi đè khi dựng, `omnitron.framework` đã
commit, rồi đến siêu dữ liệu kho lưu trữ của gói framework đã khóa. Các gói cũ
không có siêu dữ liệu kho lưu trữ sẽ dùng kho lưu trữ được khai báo của gói
trình dựng. Quá trình phát triển dạng liên kết sử dụng bản checkout được liên kết
của nó trừ khi một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ
sẽ báo lỗi thay vì âm thầm chọn nguồn khác.

Một ghi đè có chủ đích cho từng bản dựng sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất
kỳ ghi đè biến môi trường không rỗng nào đều yêu cầu phiên quản trị viên hiện
hành và một mục đích kiểm toán bền vững trước khi quá trình dựng bắt đầu. Các tập
lệnh nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông
dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của bộ điều khiển.
Nhật ký kiểm toán chỉ ghi lại tên biến môi trường, không bao giờ ghi giá trị của
chúng. Một đối tượng môi trường rỗng không được coi là một ghi đè. Người vận
hành vẫn có thể dựng các dự án đã đăng ký bằng thiết lập nguồn đã commit và môi
trường hiện tại của bộ điều khiển. CLI cục bộ hoạt động với quyền truy cập hiện
có của người dùng hệ điều hành gọi lệnh; việc xác thực biến môi trường vẫn được
áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể xác thực cùng một yêu cầu bằng hàm
thuần `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này
trả về giao ước `FrameworkSource` và từ chối các trường không xác định, các `ref`
mơ hồ cũng như thông tin xác thực; nó không tải mã nguồn hay cấp quyền dựng.

Hộp thoại dựng trên Console hiển thị các tùy chọn tương tự trong mục
**SDK source**. Các bản dựng thông thường không cần điền thêm trường nào. CLI và
Console báo cáo kho lưu trữ, ref và commit chính xác đã chọn trong tiến trình
dựng. Các ghi đè được ghi nhận cùng với yêu cầu dựng, và manifest kết quả giữ
lại kho lưu trữ đã phân giải, commit chính xác cùng mọi ref bắt buộc. Console vô
hiệu hóa các ghi đè nếu không có quyền truy cập quản trị viên hiện hành hoặc khi
một bộ điều khiển cũ hơn không báo cáo hỗ trợ; những bộ điều khiển đó giữ nguyên
hành vi chọn nguồn trước đây của chúng.
Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các
URL chứa mật khẩu hoặc token HTTP sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client
riêng của pnpm. Workspace sạch được chọn cung cấp `pnpm-workspace.yaml` và
`.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm các lệnh
`tokenHelper` chỉ dành cho người dùng. Cấu hình registry theo scope, TLS và proxy
tuân theo cùng thứ tự ưu tiên như lệnh cài đặt đóng băng. Quá trình xác minh tải
xuống không bao giờ thực thi các hook vòng đời gói hay `.pnpmfile`. Các byte nén
gốc phải khớp với SHA-512 đã commit trước khi nội dung của chúng có thể xác lập
danh tính gói.

Hãy chạy bộ điều khiển trong một môi trường thông thường không có các biến chuyển
hướng kho lưu trữ/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá
trình xác minh nguồn từ chối các ghi đè này vì chúng có thể làm thay đổi kho lưu
trữ được kiểm tra. Bộ thực thi phát hành kế thừa các khóa môi trường xung quanh.
Một yêu cầu registry nội bộ đòi hỏi phải xóa bớt một khóa sẽ bị từ chối trước
khi khởi chạy worker; một môi trường không đầy đủ không được coi là môi trường
tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Dựng từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký cung cấp commit được chọn của nó;
không cần dịch vụ lưu trữ dự án phải kết nối được để sao chép các đầu vào cục bộ
đó. Hãy chỉ định tường minh kho lưu trữ SDK cục bộ khi commit của nó chỉ có trên
máy dựng:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình dựng vẫn tạo các bản sao chép sạch, thực hiện cài đặt đóng băng cùng các
cổng kiểm tra đã khai báo và xác minh nội dung tệp lưu trữ. Cần phải có sẵn các
gói phụ thuộc đã chuẩn bị hoặc một registry có thể truy cập; việc chọn Git cục
bộ không làm cho các gói bị thiếu tự xuất hiện. Để dựng hoàn toàn ngoại tuyến,
hãy chuẩn bị trước các gói phụ thuộc đó và mọi dữ liệu mẫu cho cổng kiểm tra.

Việc công bố mã nguồn là một quan sát riêng biệt tại thời điểm dựng. Một kho lưu
trữ cục bộ có thể là đầu vào dựng hợp lệ mà không cần phải được công bố lên máy
chủ từ xa. Lỗi mạng hoặc không truy xuất được phả hệ commit là trạng thái
**chưa được xác minh**, chứ không phải bằng chứng cho thấy commit chưa được công
bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm cũng không chứng minh được
việc công bố. Chính sách `release.requireOnRemote` của stack quyết định xem việc
công bố từ xa đã được xác nhận có bắt buộc để triển khai hay không. Khi bỏ qua
hoặc đặt là `false`, việc công bố không phải điều kiện tiên quyết; một bản phát
hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực
thi nghiêm ngặt, kể cả với các nguồn tạo được nhập vào. Các ghi đè nguồn không
bỏ qua cổng kiểm tra, kiểm tra tổng kiểm hay chính sách đó. Những trạng thái này
không bao giờ biểu thị nơi một ứng dụng đang chạy. Việc sử dụng ngoại tuyến cũng
yêu cầu các nguồn đã chọn, gói phụ thuộc và các cổng kiểm tra đã khai báo phải
sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show`
xác định nguồn framework và số lượng gói. Dùng `--json` trên CLI để kiểm tra các
phiên bản npm và mã băm toàn vẹn đã ghi nhận. Trên một stack từ xa, một bản
phát hành từ registry yêu cầu chủ sở hữu thực thi đã được xác minh và đích Node
tương thích. SDK ứng dụng của nó vẫn giữ nguyên đồ thị gói đã đóng gói chính xác
do nguồn tạo xác định; nó không bắt buộc phải dùng chung commit SDK với chủ sở
hữu. Chỉ riêng việc nâng cấp backend có thể để lại một chủ sở hữu cũ hơn tiếp
tục quản lý các ứng dụng.

Quá trình tiếp nhận bản phát hành thu thập bằng chứng bản địa thông qua cùng thông
tin xác thực SSH đã đăng ký, xác minh máy chủ và điểm cuối Netron riêng tư như
khi cài đặt. Nó không suy diễn khả năng tương thích từ phiên bản daemon công
khai hay đòi hỏi ứng dụng phải dùng SDK của bộ điều khiển. Trình thăm dò chủ sở
hữu được quản lý từ xa hiện tại hỗ trợ các bản cài đặt systemd trên Linux; cài
đặt cục bộ xác minh chủ sở hữu thường trú và tệp thực thi bản địa ngay trên máy
chủ cục bộ. Việc thay đổi chủ sở hữu hoặc quyền cấp của bộ điều khiển sẽ làm mất
hiệu lực của bằng chứng. Chủ sở hữu không khả dụng, đích cài đặt chưa hoàn chỉnh
hoặc daemon bị ghép cặp sẽ dẫn đến từ chối trước bất kỳ quá trình di chuyển dữ
liệu hay khởi động lại ứng dụng nào. Hãy khắc phục điều kiện được nêu và lặp lại
bước kiểm tra bản phát hành; việc thay đổi dấu thời gian dựng không tạo ra sự
tương thích.

Ghim `--project-commit` để tái lập lại một bản dựng. Đối với các nguồn được liên
kết, `--omni-commit` chọn một bản sửa đổi. Đối với các gói từ registry, nó kiểm
tra đúng commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tài nguyên tĩnh cho môi trường gateway của stack đó.
Quá trình triển khai giữ lại các thư mục dựng đang được gắn bởi các gateway đang
chạy và đã dừng, bao gồm cả các gateway cũ gắn trực tiếp một bản dựng. Việc
thiếu liên kết `current-<project>-<stack>` không làm hệ thống nhận nhầm sang bản
dựng khác: điểm gắn gốc vẫn được bảo vệ khỏi quá trình dọn dẹp theo chính sách
lưu giữ. Các tab trình duyệt hiện có vẫn giữ được quyền truy cập vào các tài sản
được băm theo nội dung của chúng khi một bản dựng mới hơn được công bố.

`--keep-source` giữ lại các bản sao chép dựng sau khi thành công. `--skip-gates`
ghi nhận các cổng kiểm tra là chưa chạy; nó không tạo ra một bản phát hành đã
xác minh phù hợp cho một stack yêu cầu các cổng kiểm tra đó.

Để chạy các bước kiểm tra hiện có của workspace dưới dạng cổng kiểm tra phát
hành, hãy khai báo tên các script của chúng trong tệp `package.json` của
workspace. Ví dụ, đặt
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
khi cả hai script đều tồn tại. Từng script chạy tuần tự qua `pnpm run` với giới
hạn thời gian cho mỗi cổng kiểm tra (`1..1440` phút nguyên; các cổng kiểm tra
không được liệt kê mặc định là `120` phút và mỗi `GateOutcome` ghi lại
`timeoutMs`). Tên cổng kiểm tra không xác định hoặc thời gian chờ nằm ngoài phạm
vi hợp lệ đều làm thất bại cả bản xem trước lẫn bản dựng, và trình dựng sẽ xác
minh lại chính sách cổng kiểm tra được ghim trong Git cùng nội dung script trước
mỗi cổng kiểm tra. Một script bị lỗi hoặc bị gián đoạn sẽ khiến mọi cổng kiểm
tra phía sau bị đánh dấu là `not-run`. Chỉ dùng một định nghĩa cổng kiểm tra cho
mỗi workspace. Một dự án cung cấp đồng thời danh sách này (hoặc
`gateTimeoutMinutes`) và `scripts/gates.mjs` sẽ không qua được bước xác thực.

Đọc kết quả các cổng kiểm tra và danh sách tạo phẩm trước khi triển khai.
Manifest mô tả những gì đã được dựng; nhật ký kiểm toán của daemon mô tả bản
phát hành mà một stack đã tiếp nhận.

## Hiểu rõ những gì đã được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một bản phát hành (release) là một bản build được lưu trữ có thể được triển khai lên nhiều stack; việc build hoặc tải xuống bản phát hành không khởi động bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau đây:

| Bằng chứng | Điều mà nó xác nhận |
| --- | --- |
| Release manifest (tệp kê khai phát hành) | Các commit mã nguồn, cổng kiểm tra build (build gate) và các artifact đã đóng gói |
| Danh mục stack hiện tại (Current stack inventory) | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi kiểm toán `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì các probe đã đo đạc, trên stack nào và vào thời điểm nào |
| Bản chụp công bố Git (Git publication snapshot) | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Releases**. Mục **Deployment state** liệt kê các stack của dự án, vị trí triển khai (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong phần chi tiết bản phát hành và chi tiết stack. Các liên kết stack và bản phát hành kết nối các chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn; đây không phải là số lượng triển khai đang hoạt động. Trạng thái **High host load** ghi nhận khi mức tải trung bình trong 5 phút của máy chủ build vượt quá số lõi CPU tại thời điểm các bước kiểm tra kết thúc; kết quả của các cổng kiểm tra (gate) vẫn tách biệt.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình nhưng chỉ có stack từ xa đang chạy. Một bản phát hành lịch sử hiển thị bên cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build đó sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh (verified launch receipt): ID bản phát hành, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời gian xác minh sẽ đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy quan sát được đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và các bản phát hành bị trộn lẫn vẫn được hiển thị rõ ràng. Biên nhận xác định artifact đã được chấp nhận lúc khởi chạy; nó không liên tục kiểm tra mã nguồn đã nạp sẵn trong bộ nhớ. Tuyệt đối không suy diễn danh tính khởi chạy từ bản ghi kiểm toán gần nhất, tên thư mục hoặc dấu vết build-cache. Một node không thể truy cập hoặc một yêu cầu danh mục thất bại vẫn mang trạng thái không xác định (unknown), chứ không phải đã dừng hoặc trống. Biên nhận khởi chạy tin cậy node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là các chứng thực từ xa có chữ ký để chống lại máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận của nó. Trình đọc dùng chung yêu cầu hai thông tin này phải khớp nhau khi owner cung cấp generation. Cơ chế này bao gồm các thread worker, process pool và các ứng dụng chỉ chạy worker vốn không có một PID chính duy nhất; `pid: null` không có nghĩa là một ứng dụng như vậy đã dừng. Việc thay thế tiến trình con sẽ làm mất hiệu lực của biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, quá trình thay thế tự động sẽ lặp lại bước xác minh tệp thực thi gốc và môi trường loader trước khi spawn. Khi tập thành viên đã ổn định, owner kiểm tra lại bản phát hành đã cài đặt và chỉ xác nhận đúng các tiến trình con của supervisor và các pool worker đang hoạt động được quan sát xuyên suốt lần kiểm tra đó. Một tệp bị thay đổi, bước tiếp nhận thất bại, worker bị thiếu hoặc thao tác dừng diễn ra đồng thời sẽ giữ nguyên lý do ở trạng thái **unreported** (chưa báo cáo) một cách rõ ràng. Do đó, việc tái chế worker bình thường có thể lấy lại được biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước (resize) hoàn thành một phần có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng (readiness) và số lượng worker được yêu cầu vẫn là hai quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bằng một PID hợp lệ (giá trị dương). Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** (chưa báo cáo) cho đến khi một owner đã cập nhật có thể quan sát lần khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng bị thiếu này. Đối với các stack phân tán, mỗi replica vật lý mang generation và biên nhận riêng của nó; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm bản phát hành hiện tại chưa được báo cáo hoặc lịch sử/danh mục không khả dụng; `1` có nghĩa là lệnh thất bại. Đầu ra JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Inspect installed files** trên hàng Deployment state của stack, hoặc cờ `--inspect-installed` trong CLI. Đây là thao tác chỉ đọc tường minh dành cho người xem (viewer); nó không bao giờ chạy trong quá trình thăm dò trạng thái (status polling) và không bao giờ khởi động lại ứng dụng. Node gắn kết lượt đọc của nó với các quan sát mới nhất từ owner về tiến trình, thời điểm bắt đầu và điểm vào (entry point), sau đó băm các kho lưu trữ (archive) được giữ lại và tệp bootstrap hiện tại. Controller đối chiếu mã SHA-256 **và số byte** của archive với mọi manifest dự án khớp tương ứng.

Kết quả sẽ tách biệt bản phát hành nền được giữ lại khỏi các sửa đổi đã cài đặt. Một tệp bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ mang trạng thái **modified** (đã sửa đổi). Các artifact được tái sử dụng có thể khớp với nhiều bản phát hành: tất cả các ứng viên đều được hiển thị ở trạng thái mơ hồ (ambiguous). Trên các bản cài đặt đóng băng (frozen installation), `InstalledArtifactObservation` cũng có thể mang tối đa hai `retentionPins` (`{ releaseId, manifestSha256 }` từ biên nhận v2 riêng tư, bị xóa khi xảy ra `changed-during-inspection`) chỉ đóng vai trò gợi ý giữ lại tích cực — không bao giờ là bằng chứng về mã nguồn đã nạp và không bao giờ là quyền để xóa các bản phát hành không được ghim. Việc khớp bootstrap chỉ là một bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp vẫn chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các archive bị thiếu, backend node không được hỗ trợ, dấu build (build stamp) không khả dụng, lỗi danh mục (catalog) và các thay đổi trong lúc kiểm tra vẫn được báo cáo rõ ràng, thay vì trở thành kết quả khớp giả. Đầu ra JSON bổ sung một tập hợp `installed` riêng biệt mà không thay đổi `runningRelease`; các sửa đổi, sự mơ hồ hoặc lượt kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra có giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, tám archive cho mỗi bản cài đặt, 512 MiB cho mỗi archive và 2 GiB dữ liệu archive đầu vào trên mỗi node. Các tiến trình con xử lý archive có thời hạn 10 giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do giới hạn thời gian. Các bản cài đặt lớn hơn hoặc thiếu nguồn sẽ cần một cuộc điều tra toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hoặc nội dung archive nào được chấp nhận từ người xem.

Nhãn trung lập **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** có nghĩa là manifest đã ghi nhận kết quả công bố mã nguồn tích cực. **Git: unpublished source** có nghĩa là nó đã ghi nhận kết quả âm tính, bao gồm cả nguồn được chỉ định rõ là cục bộ (local). **Git: unverified** có nghĩa là trình build không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng về mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên kho lưu trữ artifact hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh (branch) và thẻ (tag) hiện tại của origin đã khai báo. Chỉ riêng các tham chiếu từ xa được lưu trong bộ nhớ đệm (cached remote refs) không thể xác lập việc công bố. Các manifest cũ hơn vẫn giữ nguyên quan sát theo dõi từ xa (remote-tracking) yếu hơn do trình build của chúng tạo ra; việc nâng cấp Console không làm tăng độ mạnh hay viết lại các biên nhận đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để một đợt nâng cấp không âm thầm làm mất hiệu lực các bản phát hành đã ghim hoặc thao tác rollback.

Các cấu hình được nhập vào (imported) giữ nguyên namespace runtime của chúng. Trạng thái triển khai liên kết namespace đó với cặp dự án/stack chuẩn (canonical) và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn giữ nguyên ở trạng thái không chắc chắn rõ ràng; không cần đăng ký thêm dự án nào.

Điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` export các hàm `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và kiểm toán hiện có mà không cấp phát (provision), khởi động, dừng hoặc triển khai bất cứ thứ gì; `preparationFromRun` và `deploymentConfirmed` từ chối các lượt chạy phát hành (issuer) hoặc triển khai mà các bước của chúng báo cáo `remoteOutcome === 'unconfirmed'`.

## Danh tính phần phụ thuộc {#dependency-identity}

Đối với quá trình phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các ghi đè tương đối `file:` và `link:` được phân giải từ workspace tiêu thụ (consumer workspace) trong hồ sơ phát triển, bao gồm cả các phần phụ thuộc bắc cầu (transitive dependencies). Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các archive đã commit.

Gói bundle cục bộ mang theo các gói trong workspace và các ghi đè archive `file:` cục bộ. Nó yêu cầu pnpm cung cấp các ghi đè đang có hiệu lực, xác thực tên gói của từng archive, và ghi lại phiên bản cùng mã SHA-256 của archive đó vào `BUNDLE.json`. Đích đến sẽ cài đặt chính xác các byte đó. Một archive bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại một lần nữa trước khi gói bundle hoàn tất; việc thay đổi một archive trong lúc đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và các lockfile cũng tham gia vào bộ nhớ đệm build (build cache) của ứng dụng, bao gồm cả các thay thế cùng phiên bản.

Các phần phụ thuộc trực tiếp và phần phụ thuộc tùy chọn sử dụng cùng ghi đè như các thành phần tiêu thụ bắc cầu. Các ghi đè phiên bản từ registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trên đích đến; cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một phần phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, xóa ghi đè archive cục bộ, và xác minh một lượt cài đặt sạch trước khi triển khai.

### Xác minh phần phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên bản chính xác với mã SHA-512 đã lưu của nhà xuất bản. Một lượt tải lên đã được chấp nhận, một thẻ phân phối (distribution tag) và một tarball có thể tải xuống có thể trở nên khả dụng ở các thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một bộ nhớ đệm mới (fresh cache) để kiểm chứng cùng chỉ mục (index) như khi cài đặt. Nếu lượt đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh mã SHA-512 của các byte đã tải xuống với cả tính toàn vẹn trên registry (registry integrity) lẫn biên nhận chuẩn bị (Omnitron 0.4.51 ghim Xec `0.13.11` và Kysera `0.10.8`). Khi toàn bộ lô (batch) đều khớp, hãy cập nhật các tệp manifest và lockfile cùng lúc. Giữ mọi ngoại lệ về tuổi phát hành tối thiểu (minimum-release-age) giới hạn trong phạm vi một phiên bản gói chính xác đã được xác minh. Chạy hai bản build từ hai bản checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và đích (target). So sánh runtime, các archive ứng dụng và tài nguyên tĩnh (static assets), sau đó kiểm thử việc tiếp nhận (admission) các archive thu được trên runtime đích. Các đăng ký bản phát hành đang hoạt động tiếp tục tham chiếu đến các mã băm (digest) gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace của dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi động stack từ xa sẽ gán một ID thao tác (operation ID) cho việc cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc bản phát hành đã chọn. Hai stack dùng chung một máy chủ và cùng tên ứng dụng sẽ có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu giữ trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó đằng sau một nút điều khiển tường minh. Sử dụng **Audit** cho các lần khởi động đã được ghi nhận và **Releases** cho bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một checkout Omnitron nằm cùng cấp (sibling checkout). Trình dựng bản phát hành tái tạo lại bố cục tương đối đó bằng các bản clone sạch của những commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng cơ chế xác thực này thông qua entry point chỉ dành cho Node là `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối nhiều source root bên ngoài, các target không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra xem các liên kết đã cài đặt và package manifest có tồn tại hay không. Các dependency đã được phát hành không cần bố cục sibling-checkout. Không được thay thế bước xác thực này bằng số lượng liên kết cho phép: việc thêm một module framework không làm thay đổi tính tái tạo được của một bố cục.

Khi xác thực lockfile tiền nhiệm đã được vá lỗi trong lần chuyển đổi đầu tiên sang scoped registry, `@omnitron-dev/omnitron/source-layout` cũng export `previousPrismLayout(lockfile, selector, digest)` (yêu cầu selector chính xác dạng `'@omnitron-dev/prism@<semver>'` và chuỗi digest SHA-256 64 ký tự hex khớp với `patchedDependencies` của lockfile và `patch_hash` của mọi snapshot Prism). `readReleaseGraph` và `readFrameworkLayout` tiếp tục từ chối mọi bản vá `@omnitron-dev/*` cục bộ trên các bản phát hành ứng viên.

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

Một bản chứng thực (attestation) ghi lại những gì các probe đã đo lường được về một bản phát hành trên một stack được đặt tên. Chỉ riêng việc build thành công không chứng minh được ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị (stage) các probe riêng của bản phát hành trên node của stack và chạy chúng dưới deployment lease của stack đó. Dự án tự cung cấp phần triển khai probe của mình. Daemon sẽ ghi lại kết quả và nguồn gốc của mã nguồn probe.

Để gửi kết quả đã được thu thập sẵn thay thế:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ dùng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra tính mới (freshness) của bản chứng thực so với lịch sử triển khai. Kết quả probe thất bại được ghi nhận vẫn là thất bại; việc lưu trữ kết quả không biến nó thành một gate đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực của nó trong vault. Các lệnh truyền tải sử dụng kho artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Thao tác pull sẽ kiểm tra bản phát hành nhận được trước khi cung cấp nó ở cục bộ. `--root <dir>` thay đổi thư mục gốc lưu bản phát hành cục bộ. `push --repair` ghi lại các object khi phát hiện kho lưu trữ bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên node build {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với địa chỉ loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một tuyến SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lượt truyền. CLI, các build job và Console đều dùng chung cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ (local forwarding) tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Giữ nguyên trạng thái vô hiệu hóa đối với phiên shell, agent forwarding, PTY và remote forwarding. Khóa riêng tư được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến kết nối, hãy xác minh dấu vân tay (fingerprint) của máy chủ SSH thông qua bước đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn quyền của writer chỉ trong các object thuộc dự án của nó và chỉ cấp cho reader quyền tối thiểu cần thiết để tải các bản phát hành đã được xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã cấu hình. Thao tác kiểm tra này chỉ đọc cấu hình. Hãy xác nhận khả năng truyền tải thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, pull nó trên một máy chủ khác và so sánh mã băm SHA-256 của index. Tuyến SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Việc lặp lại thao tác sẽ kiểm tra index S3. Các endpoint loopback trên những máy khác nhau trỏ tới các dịch vụ riêng biệt trừ khi tuyến kết nối được cấu hình. Hãy nâng cấp tất cả client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi index định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực writer độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các consumer của dự án đó. Cấp cho writer quyền PUT có điều kiện và GET trên các object của dự án. Giữ danh tính quản trị trên máy chủ lưu trữ. Kiểm chứng quyền truy cập bằng một bản phát hành giả lập trước khi gán profile làm việc. Một reader phải không thể ghi, một builder phải không thể ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh đối với một index đã biết phải thất bại. So sánh digest của index thực tế và các byte của archive sau khi pull trên từng máy chủ tham gia cũng như sau một lần truyền bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Vô hiệu hóa chuyển tiếp Unix-socket và reverse forwarding, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho từng node và đảm bảo tài khoản có thể đọc được các public key được ủy quyền. Xác nhận chính sách `sshd -T -C` thực tế đang có hiệu lực và kiểm thử cả một đích được phép lẫn một đích bị từ chối. Giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Hãy kiểm tra cả trạng thái hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với thao tác ghi có điều kiện (conditional writes). Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các lượt ghi có unsigned-trailer giả mạo trong những điều kiện được nêu ở thông báo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không tự động xác minh chữ ký của request. [Thông báo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Lưu giữ các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Nếu không có `--yes`, lệnh prune chỉ báo cáo những gì nó sẽ xóa. Qua RPC (`OmnitronRelease.prune`) và trong Console tại **Releases → Prune**, việc xóa yêu cầu mã digest `review` 64 ký tự hex do bản xem trước trả về (`apply: true` kiểu cũ bị từ chối) và hỗ trợ giới hạn phạm vi theo từng dự án. Thao tác dọn dẹp được áp dụng sẽ bảo vệ các bản phát hành được nêu tên trong các bản ghi triển khai mới nhất và các lựa chọn stack đang hoạt động (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, cùng bằng chứng từ worker hoặc consumer). Nếu lịch sử đó không khả dụng hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp thông thường sẽ từ chối thực thi. Cơ chế bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact phục hồi và điều tra các lần triển khai ngoài luồng (out-of-band) trước khi xóa.

Việc giữ lại một artifact chỉ là một phần của quá trình khôi phục. Ứng dụng trước đó vẫn phải tương thích với schema hiện tại. Xem [Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

### Loại bỏ archive sau khi xác nhận {#post-confirmation-archive-retirement}

Trong kho lưu trữ bản phát hành riêng của daemon mặc định trên controller (được bỏ qua bất cứ khi nào `OMNITRON_RELEASES_DIR` được thiết lập, có bản build đang chạy hoặc đang chờ, audit không khả dụng, hoặc bất kỳ stack nào còn thao tác chưa hoàn tất, bằng chứng bố trí chưa đầy đủ hoặc bản phát hành ứng dụng chưa được xác nhận), một lần triển khai hoặc bàn giao mới đã được xác nhận sẽ tự động loại bỏ các archive ứng dụng lỗi thời không còn được tham chiếu:

- **Các tập được bảo vệ:** giữ lại 5 bản build hoàn chỉnh mới nhất cho mỗi dự án vật lý (danh tính `project` + `omni`), các lựa chọn stack đang hoạt động, các xác nhận khởi chạy, các đích triển khai đang hoạt động và bản phát hành rollback, các bản phát hành worker/consumer, chuỗi producer được nhập (imported), các checkout có `src/`, và các lượt truyền `files:job:*` đang hoạt động.
- **Giải phóng grant đã tiêu thụ:** chỉ giải phóng một grant xuất bản Files đã tiêu thụ sau khi duyệt ngược một chuỗi triển khai đã xác nhận liên tục qua ít nhất hai lần thay thế đã xác nhận (`depth >= 2`, giữ nguyên khả năng rollback) và xác minh một transfer job hoàn chỉnh duy nhất khớp với inode của thư mục bản phát hành vật lý.
- **Tách nguyên tử và thu hồi ở phía nhận:** dưới khóa ghi SQLite, kiểm tra lại quyền sở hữu, đổi tên một cách nguyên tử `<release>/artifacts` thành `<release>/.retired-artifacts`, và chỉ unlink các file nén `.tar.gz` đã được xác minh (cô lập các archive bị hỏng hoặc chưa hoàn chỉnh thay vì xóa các byte chưa được xác minh). Thư mục bản phát hành, đường dẫn gateway `statics/`, `manifest.json` và log chuẩn bị vẫn được giữ nguyên, cây cài đặt của worker đang có không bị đụng tới, các bản phát hành đã loại bỏ sẽ biến mất khỏi danh sách có thể triển khai (`loadRelease` từ chối với lỗi `'The release archives have been retired'`), và kết quả được ghi audit là `release.retention.archived` hoặc `release.retention.deferred`. Sau khi quá trình nâng cấp đã xác nhận trên controller loại bỏ một archive lỗi thời ở cục bộ, controller cũng thông báo cho các slave nhận đang rảnh qua `OmnitronFileNode.confirmArchiveRetirement` (khi `OMNITRON_RELEASES_DIR` chưa được thiết lập) để tách và xóa an toàn các archive bản phát hành lỗi thời đã xác minh cùng các cây cài đặt đã được chứng minh là đã dừng thông qua thao tác duyệt descriptor `O_NOFOLLOW` (ghi audit `release.retention.recipient-archived` hoặc `release.retention.recipient-deferred`), đồng thời xử lý lại tối đa 4 tác vụ dọn dẹp phía nhận bị hoãn cũ nhất ở các lần khởi chạy được xác nhận tiếp theo.

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và công cụ tài khoản thuộc về repository của ứng dụng. Omnitron cung cấp hạ tầng truyền tải node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Namespace bắt nguồn từ tên dự án đã đăng ký, viết hoa toàn bộ và thay thế các dấu câu bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án có tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó dùng một tiền tố tùy chỉnh.

Hợp đồng này cho phép một ứng dụng riêng tư đóng vai trò môi trường kiểm thử tích hợp mà không làm lộ danh tính của nó vào trong framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là một entry point dành cho server/CLI: hãy giữ nó tách khỏi bundle trình duyệt và để daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. CLI thông thường và các Pipeline trên Console vẫn là giao diện chính để chạy và theo dõi quá trình triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị (stage) xong một bản build. Để biết liệu nó có kích hoạt đúng ứng dụng dự kiến hay không, hãy kiểm tra riêng đích đã lưu và biên nhận thực thi. Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải tuyến đích dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện duy nhất không có thử lại hay phụ thuộc. Đích này gắn kết dự án, stack, ID node, commit của operator, revision và digest của artifact. Node phải khớp với bước thực thi. |
| Đây có phải yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID của lượt chạy và Pipeline, revision định nghĩa kỳ vọng, đích và digest rà soát tùy chọn. Một lượt chạy có tham số truyền vào không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu trạng thái thành công cho cả lượt chạy và bước Xec duy nhất, mã thoát bằng 0 và dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` tương ứng. |

Hãy sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi. Hàm này sẽ từ chối các hàng không liên quan từ các controller cũ vốn bỏ qua phạm vi. Một tuyến đích đã lưu không tự cấp quyền hạn nào. Đối với trạng thái tiến trình hiện tại, hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí bố trí stack, trạng thái tiến trình và lịch sử triển khai tách biệt |
| `omnitron release show <id>` | Kiểm tra các commit, gate và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm ảnh hưởng đến bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng biệt được định danh theo phiên bản gói và mã băm artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Khi mở lại một bản phát hành từ xa đã được chuẩn bị sẵn, hệ thống sẽ tái sử dụng các đường dẫn ứng dụng đã ghi nhận của nó (bao gồm cả `directory`/`treeSha256` chính và `requestDirectory`/`requestTreeSha256` của quá trình bàn giao có quản lý cùng `installationDigest`) và xác thực toàn bộ thư mục, tài khoản cũng như bảng ánh xạ cặp **trước khi** giải nén hoặc chạm tới bất kỳ ứng dụng nào — từ chối mọi cặp bị thay đổi hoặc thư mục không khớp thay vì cấp phát thêm các thư mục tránh xung đột UUID. Nếu quá trình truyền tải, xác thực gói lưu trữ hoặc kiểm tra đích thất bại, các tệp ứng dụng hiện có vẫn được giữ nguyên. Các bản phát hành đã kiểm định không bao giờ cài đặt gói khi mới đến đích. Đường dẫn gói phát triển kế thừa tường minh có các bước kiểm tra cài đặt và engine riêng; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm định bị từ chối.

Biên lai cài đặt ghi lại SDK và payload không đổi của ứng dụng, danh tính producer và consumer, đích thực thi chính xác và ràng buộc chủ sở hữu vật lý. Việc tái sử dụng biên lai của một chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó trùng khớp. Giai đoạn chuẩn bị không thực thi đánh giá mô-đun ứng dụng. Một mục đã cài đặt phải vượt qua kiểm tra biên lai trước khi thực hiện nội suy khởi động (bootstrap introspection) hoặc chạy script; việc thiếu hoặc chỉnh sửa biên lai không thể âm thầm biến nó thành ứng dụng phát triển.

Đối với mỗi node, tất cả các artifact được chọn phải cài đặt và di trú (migrate) thành công trước khi xuất bản các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, không ứng viên nào trên node đó được kích hoạt. Các bước di trú thành công trước đó có thể đã commit: đây không phải là một giao dịch phân tán trên nhiều cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình xuất bản bảo toàn định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp host tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua thao tác thay thế tệp nguyên tử. Một bản chụp đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi xuất bản hoặc đăng ký thất bại. Quá trình xuất bản nhiều tệp có thể bị gián đoạn; bước kiểm tra tiền điều kiện nâng cấp host (host-upgrade preflight) sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được hoàn tác; hãy kiểm tra tình trạng sức khỏe ứng dụng và kết quả triển khai.

### Xây dựng trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã xuất bản của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận đúng ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | Mã SHA đầy đủ của A. Nhánh đang checkout, tham chiếu nhánh cục bộ của nó và HEAD phải khớp với nhau. |
| `commit` | Mã SHA đầy đủ của B, một commit khác bắt nguồn từ A. Tham chiếu theo dõi từ xa cục bộ và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | Mã SHA-256 chữ thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có duy nhất một URL fetch và một URL push giống hệt nhau. |

Issuer sẽ xây dựng một bản chụp sạch từ tham chiếu theo dõi đã được xác minh, giữ nguyên bản checkout đã đăng ký cùng các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối đều sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho các bước xem xét, chuẩn bị, kích hoạt và đối soát sau khi mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên lai của thao tác đó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với bàn giao backend, hãy xác minh riêng mọi [biên lai mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử chọn lọc, bản dựng trên issuer và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử chọn lọc:** xem trước những cổng kiểm thử nào một bản dựng sẽ chạy tại một bản sửa đổi đã ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (truyền `--test-scope <digest>` được trả về sẽ ràng buộc bản dựng với đúng lựa chọn đó; lưu ý rằng các bản shallow clone không có lịch sử `--test-base` sẽ không thể chứng minh tập bị ảnh hưởng). Các dự án triển khai cổng chọn lọc sẽ cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact từ producer cũng có thể áp đặt `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Bản dựng trên issuer và gói registry ngoại tuyến:** ủy quyền xây dựng bản phát hành cho một node issuer đã ghi danh bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (xác thực `--run-id` trước khi phân giải đường cơ sở kiểm thử, đọc hết toàn bộ luồng stdout trước khi xác thực biên lai bản dựng của issuer, và giữ lại `releaseBuild` bất cứ khi nào một bước từ xa kết thúc với `remoteOutcome === 'unconfirmed'`;
  hoặc kiểm tra kế hoạch dựng bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản dựng trên issuer Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp một mirror ngoại tuyến đã được xác minh thông qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` native:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản dựng web tĩnh lẫn `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact native.
- **Áp dụng SDK đóng gói sẵn (vendored) và chuẩn bị hoàn tác:** đóng gói một bản sửa đổi Omnitron sạch
  bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng thông qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một stack consumer sang bản phát hành SDK mới từ registry, hãy chuẩn bị bản chụp hoàn tác của nó bằng
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  sau đó kiểm tra token đã chuẩn bị thu được bằng
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` và `--check` loại trừ lẫn nhau, và `--previous` yêu cầu phải có `--registry-artifacts`).

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn chặn lỗi `ChunkLoadError` khi người dùng vẫn mở tab trình duyệt qua nhiều đợt triển khai frontend, hãy giữ lại các tài nguyên đã băm trước đó trong nhóm tài nguyên bất biến của host tại `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256 cho toàn bộ thư mục. Quá trình xuất bản từ chối các xung đột URL có nội dung byte khác nhau, ghi lại một manifest đang chờ xử lý bền vững để phục hồi sau sự cố, và trả về phản hồi `404` thực sự kèm `Cache-Control: no-store` đối với các tài nguyên không tồn tại (không bao giờ trả về trang HTML dự phòng của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward` (theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)`, `publishLocalAssets` và `verifyLocalAssets` (`LocalAssetProof`) từ `@omnitron-dev/omnitron/operations`.

### Dàn dựng gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu dàn dựng (staging) trong lần chuyển giao Files **đầu tiên**. Từ một bản checkout controller đã dựng với một chính sách ứng dụng đã được xem xét, hãy dừng ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển mạch.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động trực tiếp. Một bản chuẩn bị đã tồn tại vẫn giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển đổi `preserve` kiểm tra hạ tầng đang chạy cùng cây nguồn và cây đích đã được xem xét. Thao tác quay lại (return) cũng kiểm tra thế hệ đã chọn.

Nếu bản phát hành thay đổi một mô-đun OpenResty hiện có, cả hai phía ngang hàng (peer) đều phải hỗ trợ `--stage-gateway-lua`. Hãy đưa tùy chọn này vào cùng với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644` được phép thay đổi trong cây đã mount. Thư mục đó phải tiếp tục được mount ở chế độ chỉ đọc trong cùng container gateway.

Trong thời gian dừng được giữ lại (retained stop), bên nhận xác minh các byte đã mount, kiểm tra cấu hình và cho phép một lần tải lại (reload) sau khi xác thực. Nó phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình master. Cơ chế cô lập bảo trì gateway sử dụng Redis Lua compare-and-set trên các khóa deploy và notice, đồng thời cả nâng cấp host lẫn triển khai ứng dụng đều xác minh `/` và `/api/main/health` (yêu cầu JSON `status: "online"` và từ chối trang HTML dự phòng của SPA) dưới cùng một thế hệ gateway và token thăm dò. Việc điều phối triển khai ứng dụng sử dụng `OmnitronProject.dispatchReviewedRelease` (gắn bộ đếm lượt thử dùng một lần trên controller để một lần điều phối bị gián đoạn có thể tiếp tục lại một cách an toàn một lần, yêu cầu 3 lần quan sát khỏe mạnh mới cách nhau ít nhất 5 giây và xác minh `builder.sdk` cùng các handle của nhóm worker); các đợt triển khai Linux không cần tương tác cũng có thể được thực hiện thông qua `pnpm exec xec update deploy <policy>`. Nếu thiếu phản hồi hoặc các worker bị trôi lệch, hãy giữ lại cả hai bản dựng, bản ghi dừng và nhật ký của bên nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại thao tác tải lại.

Nếu một lần tải lên gateway trực tiếp bị từ chối trước khi xuất bản, CLI bên nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và giữ nguyên nhật ký bên nhận mà không sửa đổi bộ chọn đang chạy (live selector) hay các ứng dụng đang chạy. Cả controller lẫn CLI bên nhận đều có thể xem xét một lần thử lại chỉ dành cho nội dung tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec khôi phục các đầu vào dàn dựng ban đầu từ nhật ký chuẩn bị. Bước xem xét sẽ xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang chạy và bằng chứng từ chối (giao thức 1 kiểm tra gói tải lên bị từ chối duy nhất còn nguyên vẹn khớp kích thước gói lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối định kiểu). Thao tác thử lại chỉ dàn dựng cây tĩnh mà không cài đặt lại ứng dụng, chuyển bộ chọn hay tải lại gateway.

Đối với stack cây làm việc cục bộ có giữ lại container, xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang được mount trực tiếp. Sau khi khởi động nguội trên một stack cục bộ đã tắt không có bộ giám sát hạ tầng đang hoạt động, trước tiên hãy xem xét các container được giữ lại bằng `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này đánh dấu `coldGateway: true` và yêu cầu `--review <digest>` tường minh để ghi nhận `retainedGatewaySha256`), sau đó chạy `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Việc xác nhận gateway nguội vẫn giữ các ứng dụng ở trạng thái dừng (`savedStart: null`, `launch: "separate-review-required"`) và không cấp quyền khởi chạy, cập nhật SDK, sao lưu hay di trú cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến. Chọn một ID node hoặc `--local` và cung cấp `--request` cùng chủ sở hữu và danh mục nguồn đã ghim. Biên lai sẽ báo cáo các tệp đã thêm mới và đã tái sử dụng. Điều này giúp các chunk đã băm cũ vẫn khả dụng cho trình duyệt xuyên suốt quá trình chuyển mạch.

Giao thức triển khai sử dụng các lệnh bên nhận ẩn chạy dưới tài khoản dịch vụ đã ghi danh với bộ mô tả gói lưu trữ riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi xuất bản:
`omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền phát và xác thực gói lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra chỉ đọc bằng chứng từ chối, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản xuất bản đã được phê duyệt. Hãy chạy quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp host](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

Đối với các bước di trú PostgreSQL bổ sung đòi hỏi phải dàn dựng một bản phát hành quay lại tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình di trú từ registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL đã ghi danh (`xec migrate-release`), xem [Di trú PostgreSQL bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ tải từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn bản phát hành cũ sẽ khiến bước kiểm tra trước (preflight) thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork sẽ được ghi lại và tái sử dụng cho quá trình khởi động lại có kiểm soát mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp Systemd bảo toàn liên kết runtime của unit đã được ghi lại. Các bước kiểm tra sức khỏe riêng của từng ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một lần triển khai. Hãy kiểm tra khả năng tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor được giới hạn phạm vi rõ ràng khi nâng cấp một máy chủ đang chạy phần mềm khác.
