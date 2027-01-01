---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Bản phát hành và xác minh"
description: "Build từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên một stack và lưu giữ đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# Bản phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc build một artifact khỏi việc triển khai nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng của nó. Quá trình build chạy trong các bản clone sạch và lưu trữ các gate, artifact cùng manifest của mình.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cấp cho build runner một reader riêng. Xác minh rằng các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit chính xác các phiên bản nền tảng trong pnpm catalog của bạn và registry lockfile tương ứng. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ cho repository sử dụng (consumer). Hãy commit hook đó cùng lockfile đã cập nhật. Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các package đã chọn và xác minh việc phân giải vật lý của chúng trên toàn bộ các importer trong workspace. Một profile riêng tư dưới `.omnitron/dev-sdk` cung cấp các override cục bộ và pnpm lock cho các lần cài đặt thông thường, lệnh kiểm thử và IDE. Giữ lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ quá trình build thành công, rồi làm mới các ứng dụng đang hoạt động bị ảnh hưởng có chính sách theo dõi được bật trong stack cục bộ được chỉ định. Một frontend Vite có thể phục vụ các module đã build của những package được chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt profile riêng lẻ. Tiếp tục với `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên, nhưng watcher là một tiến trình foreground: nó sẽ dừng khi lệnh đó thoát.

Khi thay đổi lựa chọn, bước đầu tiên là lưu giữ bản cài đặt dependency và các kết quả build hiện tại vào `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK trước đó mà không cần build lại hay phân giải dependency lần nữa. Hãy đặt cache trên một ổ đĩa phát triển có đủ dung lượng cho số byte lưu giữ được báo cáo. Một lần build lại đơn lẻ tường minh hoặc một lần khởi động đã được duyệt (reviewed start) cũng lưu giữ bản sao khôi phục khi lựa chọn đang được kích hoạt sẵn. Một lần trúng cache Turbo vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK đều nêu tên pha tiếp theo và hiển thị thời lượng của pha vừa hoàn thành cùng tổng thời gian đã trôi qua. Pha kiểm kê (inventory) đo lường các tệp đã chọn. Pha lưu giữ (retention) sao chép chúng và kiểm tra các bản sao. Pha xác minh (verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm cả các dependency và kết quả được tạo ra.

Các thao tác đọc tệp, kiểm tra đầu vào, băm biên nhận (receipt), xác minh archive và sao chép độc lập chạy với mức độ đồng thời có giới hạn (sao chép song song các cây thư mục anh em trên các lane dùng chung, băm bằng worker-thread có thể hủy cho các cây thư mục không tầm thường, và hạn mức file descriptor dùng chung trong quá trình xác minh archive framework đã cài đặt). Các dòng tiến trình báo cáo số tệp thông thường, symbolic link và MiB logic đã hoàn thành tối đa một lần mỗi 2 giây trong pha `retain` và một lần tại pha `verify` (tính theo byte logic bao gồm cả các ứng viên cache bị loại bỏ và các tệp được clone, không phải dung lượng đĩa vật lý). Bằng chứng ghi lại nội dung, chế độ quyền (mode) và symbolic link theo thứ tự xác định. Nếu quá trình sao chép thất bại, toàn bộ các tiến trình ghi đang hoạt động sẽ kết thúc trước khi thư mục staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lần ghi bị gián đoạn không thể xác định quyền sở hữu. Hãy dừng các tiến trình tiêu thụ mã nguồn trước khi khôi phục; hết thời gian chờ (timeout) không phải là bằng chứng cho thấy một tiến trình ghi cũ đã dừng.

Đối với một stack working-tree đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng gần nhất của nó đã giữ lại hạ tầng. Lấy một bản đánh giá khởi động mới trên trạng thái đã dừng đó, rồi truyền mã digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi động cho lần dừng đó. Các thế hệ ứng dụng đầu tiên được xác nhận sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR (`watch: false`) được báo cáo riêng. Thêm `--no-watch` cho một lần khởi động đơn lẻ đã được duyệt.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh.
Thêm `--explain` để chẩn đoán ngoại tuyến nhằm so sánh metadata registry cục bộ, revision/tree của bản checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (xác định các biên nhận macOS cũ hơn là `device-changed-without-uuid` — các biên nhận macOS mới gắn kết UUID của phân vùng APFS + inode để các lần gắn kết lại vẫn có thể xác minh được, và `verifyPreparedRegistryInputs` hỗ trợ di chuyển khỏi các biên nhận theo số thiết bị cũ) mà không cần liên hệ với execution owner (`admission: "not-checked"`).
Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ hiện tại của owner, bao gồm chuỗi các bản cập nhật runtime `local-sync` đã được chấp nhận được xác minh thông qua đường cơ sở `registrySdk` chỉ đọc đã ghi nhận trong quá trình chuẩn bị runtime cục bộ được duyệt (giúp phân giải ranh giới `registeredPath` được liên kết tới `root` vật lý của nó và không bao giờ làm thay đổi biên nhận cài đặt hay cấp quyền chọn/khôi phục SDK).
Để xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn trong các `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không đổi mà không chạm tới các stack khác, hãy chạy
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(hoặc `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Các revision của repository consumer trong `sdk reattest` và các chuyển đổi SDK chấp nhận đầy đủ Git object ID viết thường ở dạng **SHA-1 (40 ký tự hex)** hoặc **SHA-256 (64 ký tự hex)** khớp với `--show-object-format=storage` — các mã băm viết tắt và tag bị từ chối, cả hai bản checkout trong một chuyển đổi hoặc đánh giá tĩnh phải sử dụng cùng định dạng đối tượng consumer, và các revision framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) vẫn là SHA-1 40 ký tự.
Khi kiểm tra các dự án cục bộ ngang hàng có ghim một phiên bản pnpm khác trong quá trình `sdk registry --prepare/--check/--review`, hãy đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp thực thi pnpm. Trong lần chuyển đổi registry theo phạm vi **đầu tiên** (`omnitron sdk registry --previous-registry-artifacts --stack <name>` với `--prepare` hoặc `--prepared --start-stopped` và chưa có biên nhận khởi chạy SDK trước đó), bộ lập kế hoạch có thể giữ lại một bản vá `@omnitron-dev/prism@<semver>` chính xác đã commit dưới `patches/<name>.patch` (Git blob thông thường `<= 1 MiB`, được tham chiếu bởi `pnpm-workspace.yaml` và ghim bằng SHA-256 trong lockfile) để rollback sau khi xác minh nghiêm ngặt trong bộ nhớ các phép thay thế văn bản LF chính xác trên tối đa 16 tệp `dist/**/*.js` / `dist/**/*.d.ts` (tổng `<= 8 MiB`); bản vá đã xác minh xuất hiện dưới `plan.before.rollbackPatch` (được bao phủ bởi digest đánh giá), trong khi bản phát hành ứng viên phải chuyển sang một phiên bản `@omnitron-dev/prism` và commit framework khác và **không** có bản vá `@omnitron-dev/*` nào. Xem
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Sau khi dừng các ứng dụng sử dụng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các package npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và SHA-512 khớp với registry lockfile đã đóng băng. |
| Các archive SDK đã commit | `omnitron sdk vendored` | Các Git blob của archive, mã băm lockfile, tệp package đã cài đặt và các dependency bắc cầu của framework khớp nhau. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` và source repository để tái tạo. Trình build sẽ kiểm tra các archive trước khi cài đặt dự án. Sử dụng `omnitron sdk recover` nếu quá trình chuyển đổi phân phối bị gián đoạn.

## Build lại một artifact {#rebuilding-an-artifact}

Một bản build có mục tiêu phân giải cùng các tên stack như daemon. Nó đọc
`omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch,
sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra xung đột tên. Việc chọn artifact, các chương trình migration cơ sở dữ liệu và tài nguyên tĩnh của gateway đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình build clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất hướng lên đến thư mục gốc của repository. Thư mục chứa lockfile đó sở hữu việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` làm runtime dependency của mọi ứng dụng bootstrap. Trong quá trình đóng gói, trình build phân giải điểm vào công khai (public entry point) của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ không vượt qua bước kiểm tra này trước khi archive được ghi.

Build từ các commit sạch của dự án và framework cùng với các lockfile đã check-in và trình quản lý gói được ghim của chúng. Dấu thời gian build trong một package framework sạch là thời điểm commit; bản ghi phát hành ghi lại thời điểm quá trình build thực sự chạy. Một bản xuất mã nguồn không có metadata Git có thể cung cấp `SOURCE_DATE_EPOCH` theo số giây Unix nguyên cho dấu thời gian build. CI so sánh SHA-256 của hai archive được biên dịch và đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm archive bằng nhau chỉ xác nhận các byte được bàn giao giống nhau. Tự chúng không xác định một tiến trình đang chạy, cũng không chứng minh rằng các native dependency được build cho macOS sẽ chạy được trên Linux. Hãy sử dụng biên nhận khởi chạy (launch receipt) và runtime của máy đích khi kiểm tra một stack.

### Chọn nơi lưu trữ build {#choose-build-storage}

Trình build gốc (native builder), danh mục phát hành (release catalog), kiểm tra artifact và dọn dẹp (pruning) đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong môi trường của cả controller và CLI để đặt các bản checkout mã nguồn, các dependency build đã cài đặt, nhật ký và artifact trên một ổ đĩa chuyên dụng.

Trước tiên hãy tạo các thư mục trên một ổ đĩa build đã được gắn kết (mount). Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn gắn kết thay thế hay dự phòng về ổ đĩa hệ thống. Các kết quả build tạm thời sử dụng một thư mục riêng tư duy nhất dưới thư mục tạm gốc của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng tư đó; khi hoàn thành bình thường, thất bại hay bị hủy, thư mục này đều sẽ bị xóa. Việc chấm dứt đột ngột tiến trình build có thể để lại dữ liệu tạm. Hãy giữ đường dẫn thư mục tạm gốc ngắn gọn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ các tệp tạm.

Việc lựa chọn nơi lưu trữ thuộc về máy chủ (host). Các ghi đè môi trường theo từng bản build không thể thay đổi các đường dẫn này. Việc thay đổi thư mục không tự động di chuyển danh mục hiện có: hãy bảo toàn các artifact và bản đăng ký của nó, đồng thời phối hợp mọi việc di dời với các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt bình thường đã được duyệt.

### Đánh giá đạt chuẩn một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Hãy cài đặt các phụ thuộc trong từng bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm đã được dự án ghim sẵn. Giữ nguyên cấu hình `verifyDepsBeforeRun: error`. Việc tạo symlink trỏ tới toàn bộ thư mục `node_modules` của một bản checkout khác cũng sẽ tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng việc khớp lockfile không biến nó thành bản cài đặt của bản checkout hiện tại. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, hãy chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` khi cài đặt nếu kho lưu trữ đã có đầy đủ mọi gói cần thiết. Một gói bị thiếu sẽ bị coi là lỗi điều kiện tiên quyết. Giữ nguyên lockfile, các bước kiểm tra tính toàn vẹn của tệp lưu trữ (archive) và các script dựng được phép chạy. Việc chạy trực tiếp một tệp nhị phân kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm vào thông thường của trình quản lý gói đã chạy đạt. Các phụ thuộc native phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự kiến và sử dụng trình dựng (builder) hiện có. Trình dựng sẽ tạo các bản clone mới, cài đặt từ lockfile đóng băng (frozen lockfile), đồng thời ghi lại các gate và tạo tác (artifact) đã khai báo. Đối với các tệp lưu trữ framework được nhúng sẵn (vendored), hãy cung cấp đầy đủ revision mã nguồn của chúng và một kho lưu trữ cục bộ chứa revision đó; trình dựng sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo sẽ thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã/khai báo bổ trợ, với chế độ đọc bộ nhớ đệm Turbo bị tắt. Nó không thay thế bằng một danh sách tác vụ bộ phận. Kết quả phải khớp với mã SHA-512 của mọi tệp lưu trữ đã commit trước khi tiến hành cài đặt ứng dụng hoặc chạy các gate. Kho lưu trữ Git cục bộ là một nguồn được hỗ trợ và không yêu cầu phải push lên remote.

Các bản dựng gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với một SDK cũ hơn trong lịch sử, hãy giữ các công cụ dựng mà revision đó yêu cầu trên biến `PATH` của trình dựng cô lập. Nếu các script dựng của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Hãy chạy bản dựng đã khai báo của gói trong cùng image đó, với cùng `PATH` và chính sách mạng, trước khi đánh giá đạt chuẩn toàn bộ bản phát hành. Biên nhận (receipt) của bản dựng đầy đủ sẽ định danh các tạo tác kết quả.

Một thư mục controller cô lập giúp tách các bản đăng ký đánh giá đạt chuẩn và đầu ra khỏi registry của controller đang chạy. Hãy tạo một thư mục mới cho lần thử này, giữ daemon của nó ở trạng thái dừng và dùng cùng một thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, vốn có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong tệp `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có của nó (tệp này phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng cả hai. Trường tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ tên các `omnitron.release.gates` đã khai báo tới các thời hạn theo số phút nguyên (`1..1440`, mặc định `120` phút, được ghi nhận trong mỗi `GateOutcome.timeoutMs`). Trình dựng sẽ xác minh tên gate trong `package.json`, thời gian chờ (timeout), các đầu vào Git `omnitronEsbuildRecovery` và nội dung script — cũng như sự hiện diện/kiểu tệp của `scripts/gates.mjs` — đối chiếu với commit Git đã ghim sau khi cài đặt và trước **mỗi** gate script để các lifecycle hook không thể thay đổi chính sách gate sau khi checkout. Nếu không có cả hai, manifest sẽ ghi nhận `not-run`; một tạo tác không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` chỉ cô lập trạng thái của controller, không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng các thành phần đó cho những bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra sẽ bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đóng băng của nó. Cơ chế tái sử dụng bản dựng băm các quy tắc override hiệu lực của pnpm, thứ tự của chúng và nội dung các tệp lưu trữ override cục bộ. Do đó, các tệp được định danh theo phiên bản, các alias, các bộ chọn cụ thể theo gói cha (parent-specific selector) và các lệnh gỡ bỏ phụ thuộc đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi các byte của tệp lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; trong khi một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các tệp lưu trữ override cục bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Một gói mã nguồn có thể cài đặt bằng npm (npm-installable source bundle) là một đầu ra khác. Các dạng override được hỗ trợ của nó hẹp hơn. Cụ thể, cú pháp `parent>child` của pnpm nhắm tới một phụ thuộc con trực tiếp, trong khi override lồng nhau của npm lại ảnh hưởng đến cả các phụ thuộc con cháu sâu hơn. Omnitron từ chối thực hiện chuyển đổi không được hỗ trợ thay vì nới rộng phạm vi tác động của nó. Các tệp lưu trữ cục bộ định danh theo phiên bản cũng yêu cầu đường dẫn bản phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt được xác minh cho mục tiêu đã chọn. Nó không nới lỏng các bước kiểm tra mã nguồn, lockfile, tệp lưu trữ hay tiếp nhận runtime. Xem thêm [ngữ nghĩa override gốc của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa override của gói npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ sẽ trở thành thông tin nguồn gốc bản dựng (build provenance) công khai trong CLI, Console và các manifest được xuất ra. Hãy sử dụng Git credential helper hoặc SSH agent để xác thực. Các bản dựng phát hành sẽ từ chối các URL remote chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn (query parameter) hoặc fragment trước khi clone hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng sẽ được báo cáo là **invalid manifest**, kèm theo một lý do từ chối an toàn; nó không bị hiển thị như một bản dựng chưa hoàn tất. Catalog sẽ giữ lại không công bố siêu dữ liệu thô của nó, bao gồm cả các producer manifest nhúng bên trong. Quá trình tiếp nhận (admission) kiểm tra cùng các danh tính đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục một manifest gốc đã được xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng tới controller từ CLI hoặc từ mục **Releases → Build** trong Console. Cả hai đều gửi tới cùng một dịch vụ Netron. Job ID trả về dùng để định danh tác vụ trên mọi client. Việc đóng client sẽ để lại tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, các khe dựng (build slot) và hỗ trợ xuất bản. Hộp thoại dựng trên Console cũng đọc các năng lực tương tự và tôn trọng các controller cũ hơn chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo job ID hiện có. Hãy dùng ID đó để theo dõi hoặc hủy tác vụ. Mặc định controller khởi chạy tối đa hai bản dựng cùng lúc, hoặc một bản dựng trên máy dựng chỉ có một CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance để phù hợp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ xếp hàng chờ theo thứ tự gửi. Việc hủy một tác vụ đang trong hàng đợi sẽ gỡ bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, nhật ký (log), nhóm tiến trình (process group) và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy hiển thị trong chế độ xem **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên khắp các dự án. Người vận hành (operator) có thể hủy một tác vụ. Người xem (viewer) có thể kiểm tra tiến trình của nó. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên (administrator). Lịch sử tác vụ chỉ lưu lại tên các biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn tất được xác định là bị gián đoạn (interrupted) và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại tác vụ đó.

#### Triển khai một bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Hãy dựng trên một máy khớp với môi trường thực thi mục tiêu, bao gồm tệp thực thi Node, ABI và libc. Điểm vào tiền cảnh `release build` hỗ trợ các trình dựng CI cô lập không có controller đang hoạt động. Một kho lưu trữ phát hành tương thích S3 dùng chung đã cấu hình sẽ chuyển tiếp các bản phát hành đạt chuẩn giữa trình dựng và controller. Chỉ mục (index) được xuất bản sau khi toàn bộ byte đã tới nơi. Các trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và commit một chỉ mục định dạng 2 (format 2) bằng lệnh S3 PUT có điều kiện. Các trình xuất bản đồng thời với các bản dựng khác nhau dưới cùng một ID không thể ghi đè lên payload đã thắng. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất vào chỉ mục hiện tại. Các trình đọc sẽ xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản lên hoặc kéo dữ liệu từ kho lưu trữ dùng chung trước khi bật chế độ ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi sẽ vẫn giữ ở định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa (repair) sẽ xuất bản một snapshot định dạng 2 đã được xác minh. Các ứng dụng đã cài đặt sẵn vẫn sử dụng lựa chọn cục bộ của chúng. Endpoint S3 phải hỗ trợ các lệnh PUT có điều kiện và strong ETag.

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

Mục **Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo có đích lưu trữ đã được cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi mọi gate đều đạt và các tạo tác được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra tác vụ và sử dụng `release push <id>` để đối soát bản dựng đã hoàn tất. Một trình dựng cô lập vẫn có thể chạy bản dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã được cấu hình.

Mục **Releases → Deploy** và hộp thoại phát hành của stack chấp nhận một lựa chọn từ catalog hoặc một ID bản phát hành chính xác. Bước kiểm tra ban đầu là chỉ đọc (read-only). Tác vụ **Fetch and verify** sẽ truyền một bản phát hành còn thiếu vào catalog của controller và lặp lại quá trình tiếp nhận mục tiêu. Quá trình chuẩn bị cũng sắp sẵn (stage) các tệp lưu trữ đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau khi yêu cầu cùng một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn chỉnh được giữ nguyên trạng để phục vụ điều tra. Lệnh `stack start --release` tường minh có thể tự tìm nạp từ kho lưu trữ đã cấu hình. Cơ chế tự động khôi phục lại sử dụng lựa chọn đã cài đặt sẵn.

Trong quá trình khởi chạy, CLI tương tác và Console sẽ hiển thị các quan sát đang thay đổi của node và ứng dụng đối với dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Một quá trình truyền tải đã hoàn tất hoặc một luồng tiến trình không khả dụng không đồng nghĩa với việc khởi chạy đã hoàn thành. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Việc rollback sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại một điểm khôi phục riêng cho stack khi quá trình migration làm thay đổi dữ liệu lưu trữ bền vững.

Các khe dựng (build slot) và hợp đồng thuê triển khai (deployment lease) bảo vệ những tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập với nhau. Các bản triển khai bất biến (immutable deployment) chờ tối đa năm phút cho một trình ghi đã định danh trên một node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 sẽ báo cáo xung đột ngay lập tức. Lệnh `stack progress` và chế độ xem triển khai trên Console sẽ hiển thị node đang bị chiếm giữ và stack đang nắm giữ nó. Các node đã chiếm giữ khác sẽ được giải phóng trong khi chờ. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết đòi hỏi phải kiểm tra. Mọi node mục tiêu đều phải có thể kết nối tới để chiếm giữ hợp đồng thuê cho một bản triển khai bất biến.

Thiết kế control-plane mô tả các ranh giới quyền sở hữu và kịch bản sự cố đối với các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi lại gói Git sở hữu nó trong
`artifacts[].packageSource`. Ánh xạ `migrations` xác định các tệp migration
được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo
tường minh, bao gồm các registry có tên tệp không chứa `migrations`.

Mỗi mục đầu vào được khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256,
cùng với đường dẫn đã biên dịch và SHA-256 từ closure thực tế đã đóng gói. Trình
build sử dụng cùng quyền sở hữu cơ sở dữ liệu và các cấu hình ghi đè stack như
khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Khi
không có stack nào được chọn, nó kết hợp các stack đã cấu hình và từ chối các
ràng buộc xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà
không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong một cơ
sở dữ liệu, cũng như không kiểm kê mọi tệp mã nguồn được import. Một registry có
thể thay đổi khi thêm migration; dấu vân tay (fingerprint) của nó tách biệt với
ánh xạ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm
so sánh nội dung migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng
được import giữ nguyên bản ghi của bên tạo. Các bản ghi bị thiếu trong một
artifact cũ có nghĩa là **không xác định**, và một ánh xạ tệp migration rỗng không
chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra gói lưu trữ mà không cần chạy {#inspect-an-archive-without-running-it}

Sử dụng điểm đầu vào công khai `@omnitron-dev/omnitron/release-archive` khi công
cụ cần kiểm tra ngoại tuyến các module đã biên dịch, tệp nhị phân gốc hoặc tài
nguyên tĩnh:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được xem xét, độc lập
với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo và mục
tiêu ban đầu của nó, closure đã xác minh, cùng kích thước và SHA-256 của từng
tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng cơ chế tải bản phát hành, giải nén có giới hạn
và xác minh toàn bộ closure. Nó chấp nhận một mục tiêu khác với máy thực hiện
kiểm tra và không bao giờ import mã ứng dụng, khởi chạy owner hay ghi nhận một
cài đặt. Các tệp được yêu cầu phải là các thành phần tệp thông thường vật lý.
Quá trình băm được thực hiện theo luồng; `includeContents` cho phép lấy tối đa
4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể có tối đa 64 tệp được yêu cầu,
ngoài điểm đầu vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa dù thành công
hay thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn
được áp dụng.

Điều này chứng minh tính toàn vẹn so với manifest tin cậy, chứ không chứng minh
quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay độ an
toàn của migration. Một gói lưu trữ cũ không có bản ghi khởi chạy đã biên dịch,
closure hoặc mục tiêu sẽ bị từ chối. Trình tải dùng chung xác minh tất cả các
gói lưu trữ trong bản phát hành được chọn, vì vậy một artifact đồng cấp bị thiếu
hoặc hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một gói lưu trữ ứng dụng đã kiểm tra chứa mã đã biên dịch, các phụ thuộc
production, các gói tùy chọn đã cài đặt và các gói peer đã phân giải. Hãy build
nó với hệ điều hành, kiến trúc, tệp nhị phân Node và libc mục tiêu.
`omnitron release show <release>` và **Releases → Built with** sẽ hiển thị mục
tiêu này. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng
bao gồm mã băm (digest) của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp bootstrap của riêng mình. Việc cài
đặt cục bộ và từ xa bảo toàn cùng một đồ thị phụ thuộc đã lưu trữ: các byte của
gói, các phụ thuộc peer, phụ thuộc tùy chọn và danh tính module vẫn giữ nguyên
như những gì đã được bản build chấp nhận. Một owner được cập nhật độc lập sẽ
cung cấp khả năng giám sát tiến trình và chính xác tệp thực thi Node; nó không
thay thế các gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và
commit của owner là hai danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng cơ chế giải nén gói lưu trữ có giới hạn và xác
minh closure. Trước khi thực thi, chúng xác minh mã băm và kích thước gói lưu
trữ, điểm đầu vào khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload,
mục tiêu và các tùy chọn Node được phép. Quá trình phân phối đã kiểm tra chạy
ngoại tuyến, không cài đặt phụ thuộc hay liên kết lại đồ thị. Bất kỳ sự không
khớp nào cũng sẽ từ chối thao tác kèm theo nguyên nhân; hãy build lại cho mục
tiêu yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một gói lưu trữ đã
cài đặt.

Quá trình xét duyệt từ xa và phân phối đã kiểm tra sử dụng cùng một cơ chế thăm
dò owner gốc có xác thực. Nó xác minh trình giám sát đã đăng ký, tiến trình đang
chạy, runtime đã niêm phong và giao thức thực thi thường trú Netron riêng tư
phiên bản 1. Cơ chế thăm dò đo lường mục tiêu bằng tệp thực thi Node thực tế của
owner, độc lập với controller và shell đăng nhập SSH. Quá trình xét duyệt so
sánh nền tảng, kiến trúc, phiên bản Node, ABI gốc, SHA-256 của tệp thực thi và
libc với bên tạo của từng artifact. Một commit framework khớp nhau không thể thay
thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó;
owner cung cấp ràng buộc thực thi. ID của owner, PID và epoch của controller
được kiểm tra trước khi phân phối, đăng ký và khởi chạy. Giao thức không xác
định, daemon gắn kết hoặc quyền cấp bị thay đổi sẽ làm thao tác bị từ chối. Các
bước kiểm tra này duy trì các yêu cầu hiện có về vai trò và cô lập bên nhận
(recipient-fencing); chúng không phải là một giao dịch xuyên suốt các node. Một
owner cũ hơn có thể chạy SDK tương thích riêng của ứng dụng mà không cần đòi hỏi
các khả năng biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá
trị được ghi lại trong gói lưu trữ. Không thể chứng thực các đường dẫn module,
loader và preload bổ sung. Sau khi khởi chạy, owner xác minh điểm đầu vào ứng
dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy giúp CLI và Console
phân biệt được lịch sử phân phối với bản phát hành mà tiến trình đang thực sự
chạy.

### Diễn giải thao tác khởi chạy từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Node tiếp nhận đã khởi chạy ứng dụng hay chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng hoạt động của ứng dụng trước khi thực hiện lại thao tác khởi chạy.

Controller có thể đọc thông tin chẩn đoán theo phạm vi của bên nhận sau khi mất phản hồi SSH. Nó phân biệt giữa kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi chạy một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn được giữ lại trên node tiếp nhận.

Quá trình cấp phát có thể chờ tối đa hai phút khi các kiểm tra chưa hoàn tất duy nhất là các thăm dò sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi bản checkout của nhà phát
triển. Bản phát hành được chọn của nó xác định gói lưu trữ và manifest được dùng
cho các lần khởi chạy sau này. Cấu hình của dự án đã đăng ký vẫn cung cấp các
thư mục làm việc, môi trường, vị trí dữ liệu và hạ tầng của nó. Một stack chưa
từng chọn bản phát hành nào vẫn tiếp tục khởi chạy từ cây làm việc (working
tree) của mình.

Quá trình xét duyệt so sánh các đầu vào mã nguồn của cấu hình với commit của bản
phát hành. Các lệnh import tương đối có thể trỏ tới các cấu hình đồng cấp hoặc
tệp dùng chung ở bất kỳ đâu trong cùng repository; các tệp đó và các thư mục
cấu hình được phân phối cùng đều tham gia vào bước kiểm tra. Một liên kết tượng
trưng (symbolic link) được sử dụng và đích phân giải của nó đều tham gia: chỉ
thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte hiện tại
giống hệt nhau. Mọi liên kết được sử dụng phải được theo dõi, bao gồm cả liên
kết trong đường dẫn thư mục; đích phân giải của nó phải nằm trong cùng
repository và không được là đầu vào mã nguồn bị bỏ qua. Các quy tắc tương tự
áp dụng cho các liên kết được dùng bởi các tệp cấu hình đi kèm. Các liên kết
chưa được theo dõi hoặc thoát ra ngoài phạm vi, đích bị bỏ qua, mã được import
từ bên ngoài repository, và mã nguồn bên trong Git submodule không có ràng buộc
được xác minh riêng sẽ bị từ chối xét duyệt.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập các
tệp được kiểm tra. Các tệp runtime bị bỏ qua thông thường, chẳng hạn như các
secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là các đầu vào runtime
mà các byte của chúng không bị xác minh đối chiếu với commit bản phát hành.
Ngoại lệ này không khiến mã được import bị bỏ qua hoặc đích bị bỏ qua của một
symlink được sử dụng trở thành hợp lệ. Một biên nhận mã nguồn không chứng thực
mọi tệp hoặc dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng cần
   một điểm đầu vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh.
   Các ứng dụng bootstrap phải phân giải bộ điều hợp Titan và Omnitron tương
   thích của riêng chúng. Theo mặc định, bootstrap được đóng gói là
   `dist/bootstrap.js`. Đặt `releaseEntry` của ứng dụng để chọn một tệp
   JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị sẽ xác minh các gói lưu trữ và dàn dựng chúng trong một
   thư mục riêng tư. Nó có thể chạy trong khi stack đang phục vụ lưu lượng. Một
   quá trình chuẩn bị thành công có thể báo cáo `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng dụng đang hoạt
   động vẫn dùng mã trước đó.
   Đối với một stack cục bộ được sở hữu độc lập,
   `declarations: "refresh-required"` có nghĩa là controller cần các khai báo từ
   ứng viên cụ thể này trước khi có thể xem xét việc bảo toàn. Quản trị viên
   chạy `omnitron topology refresh <project> <stack> --release <release>` trong
   khi bản triển khai hiện tại vẫn đang phục vụ. Kiểm tra mọi lỗi thu thập trên
   từng ứng dụng. Kiểm tra lại xét duyệt và chạy
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   để xem xét các tài nguyên thực tế trước khi lên lịch dừng. Một bố trí
   yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất khoảng thời gian bảo trì ứng dụng. Để giữ cho các cơ sở dữ liệu
   và các container khác của stack tiếp tục chạy, hãy xem xét
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau
   đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này sẽ dừng các
   ứng dụng, tắt tự động khôi phục và bảo toàn quyền sở hữu hạ tầng cũng như bản
   phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ qua
   `--keep-infrastructure` khi kế hoạch đã xem xét bao gồm việc xóa container.
   Giữ lại bản phát hành trước đó hoặc cây làm việc ở trạng thái sẵn sàng để
   khôi phục.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   trạng thái sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn.
   Một lần khởi chạy thông thường tiếp theo, bao gồm cả quá trình khôi phục
   controller, sẽ chọn cùng manifest đó. Các lần tải lại dự án bảo toàn điểm
   đầu vào bản phát hành vật lý.

Controller lưu trữ ID đã chọn và mã SHA-256 của manifest trong SQLite. Owner giữ
các ứng dụng ở trạng thái cô lập (fenced) trong khi định nghĩa của chúng thay
đổi. Nếu owner mất tín hiệu xác nhận trong quá trình chuyển đổi, hãy kiểm tra
stack trước khi ban hành lệnh khởi chạy tường minh để hoàn tất thao tác. Nội
dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn việc khởi chạy.

Trước khi kiểm thử khả năng khôi phục sự cố của controller, hãy kiểm tra để chắc
chắn rằng `execution.recovery.status` là `ready` cho thế hệ mới. Việc dừng hoặc
khởi chạy một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố xảy ra
trước khi có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các
ứng dụng của mình còn trình giám sát thì chờ đối soát. Xem [Khôi phục sau sự cố
sập backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để khôi phục phiên bản trước (rollback), hãy xác nhận các ứng dụng bị ảnh hưởng
đã dừng và chạy cùng lệnh khởi chạy đó với ID bản phát hành trước. Nếu nguồn ban
đầu là cây làm việc, hãy dùng `omnitron stack start <project> <stack> --working-tree`.
Lựa chọn này ảnh hưởng đến các lần khởi chạy lại sau đó. Các migration cơ sở dữ
liệu, các thao tác ghi bên ngoài và các sự kiện đến trong thời gian ngừng hoạt
động cần có kế hoạch tương thích và khôi phục riêng. Việc rollback mã nguồn
không khôi phục dữ liệu đó.

Việc ghim cục bộ yêu cầu một owner thực thi độc lập đã kết nối trên macOS hoặc
Linux và mã băm của tệp thực thi Node được ghi lại tại thời điểm build. Một phân
bổ do controller khác sở hữu sẽ lấy bản phát hành từ controller đó. Một gateway
cục bộ đang phục vụ thư mục tĩnh có thể thay đổi thuộc cây làm việc không thể sử
dụng lựa chọn bản phát hành này. Một ứng dụng phụ thuộc vào script hoặc symlink
bên ngoài gói lưu trữ phải đóng gói phụ thuộc đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của stack cục bộ {#changing-a-local-stacks-applications}

Hãy áp dụng cùng quy trình chuẩn bị bản phát hành, dừng có xem xét (reviewed stop) và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển chưa ghim phiên bản (unpinned) cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố khả năng `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận bản phát hành (release admission) của Console sẽ hiển thị những đăng ký được giữ lại nào sẽ bị thu hồi. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ lại cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm đầy đủ các gói archive của producer cho mọi ứng dụng được nhập. Chỉ riêng mã băm script (script hash) của một shared worker không đủ để ghim SDK mà nó import.
2. Xem xét và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục tài nguyên được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và container khác của stack đó cần được giữ nguyên.
3. Khởi động tường minh bản phát hành mới. Owner sẽ xác minh chính xác các thế hệ (generation) đã dừng, hủy các trình theo dõi mã nguồn (source watch) lỗi thời, cập nhật các định nghĩa được giữ lại và thu hồi những đăng ký nằm ngoài đồ thị đích. Sau đó, nó cho phép quá trình khởi động theo thứ tự phụ thuộc thông thường. Log, artifact và hạ tầng vẫn được bảo toàn.
4. Xác minh bản phát hành quan sát được và trạng thái sức khỏe (health) của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại tường minh lệnh khởi động đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn trong SQLite. Quá trình khởi động máy (boot) và tự động tiếp tục (automatic resume) không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để khôi phục phiên bản trước (rollback), hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh bản phát hành trước của nó. Các đăng ký đã bị thu hồi trước đây sẽ được tạo lại từ những artifact đã niêm phong ban đầu đó. Một kế hoạch đã cũ (stale plan), tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững (durable write) bị lỗi sẽ chặn quá trình chuyển đổi; hệ thống không coi đó là một lần gỡ bỏ thành công.

Đối với các mở rộng một ứng dụng có thể hoàn tác trên bên nhận có công bố `stoppedStackReconciliation`, `omnitron stack check-release` và `omnitron stack start` chấp nhận `--infrastructure preserve --add-application <name>` (cho một ứng dụng độc lập không có phụ thuộc khởi động hay migration) và `--return-expansion <digest>` (cùng với `--deployment-review`) để quay về trạng thái ban đầu một cách sạch sẽ.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer đã niêm phong của mình. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có xem xét đối với tất cả các ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và cũng không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không xem xét các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ working tree đã đăng ký của nó hoặc từ một bản phát hành được chọn. Việc sử dụng local host, lấy thư mục checkout của dự án làm `cwd`, và bật `watch: true` không đồng nghĩa với việc mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm vào (entry point) của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite và không cung cấp HMR; việc chỉnh sửa trong thư mục checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. `stack start --working-tree` thay đổi các lần khởi chạy sau đó cho tất cả ứng dụng trong stack và yêu cầu dừng có xem xét đối với stack đó. `project reread` giữ nguyên bản phát hành đã chọn. Hiện tại chưa có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã nguồn working tree và mã nguồn của bản phát hành. Đừng tự ý thay thế payload đã cài đặt hoặc định nghĩa lại riêng một mục nhập của owner để giả lập cơ chế này: làm vậy sẽ bỏ qua quy trình lựa chọn và thay đổi có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu trữ bền vững trong quá trình khởi động, đọc lại (reread) và chẩn đoán, đi kèm với quá trình chuyển đổi owner giới hạn phạm vi ở các ứng dụng được chọn. Nó phải bảo toàn danh tính của các tiến trình khác, chịu được gián đoạn controller và giữ lại nguồn trước đó để phục vụ rollback. Cho đến khi hợp đồng đó được triển khai và kiểm định đạt chuẩn, một stack chứa các dịch vụ khoa học hoặc dịch vụ sản xuất dùng chung không được phép chuyển sang chế độ phát triển chỉ để sửa lỗi giao diện frontend.

### Sử dụng ứng dụng từ một dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ bản phát hành của producer được dựng độc lập. Bản phát hành của producer phải tồn tại sẵn trong kho lưu trữ bản phát hành (release store) của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console cũng hiển thị cùng giá trị digest đó trong mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Dựng consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này sẽ kiểm tra các cổng kiểm định (gate) của producer, kích thước và digest của gói archive, điểm vào đã đóng băng (frozen entry), nguồn gói (package source) và đích thực thi (execution target). Một gói archive cũ không có các bản ghi này sẽ không thể nhập được. Bí danh (alias) của consumer chỉ thay đổi tên ứng dụng trong stack của nó; nó không dựng lại gói archive hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer cùng gói archive của nó, nên vẫn hoàn toàn độc lập ngay cả khi bản phát hành producer đứng riêng lẻ bị xóa khỏi kho lưu trữ sau đó. Các lệnh nhập lồng nhau (nested imports) bảo toàn mọi tham chiếu của producer và các kết quả kiểm định độc lập của chúng.

Trong **Releases → Artifacts**, hãy mở rộng phần nguồn của một ứng dụng để xem kho lưu trữ (repository) và commit của producer, commit SDK, đích thực thi và chuỗi manifest. Đầu ra dạng văn bản và JSON của CLI cũng hiển thị thông tin nguồn gốc theo từng ứng dụng tương tự. Các trường nguồn ở cấp cao nhất của consumer vẫn mô tả bản dựng của chính nó. Đây là các thông tin đầu vào của quá trình dựng đã được ghi nhận; các quan sát về lần khởi chạy hiện tại vẫn nằm trong mục **Deployment state**.

Các ứng dụng được nhập hiện sử dụng phương thức cài đặt bản phát hành **cục bộ** đã xác minh. Hãy chuẩn bị và chọn bản phát hành consumer như mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với owner thực thi cục bộ, đồng thời adapter riêng và các gói phụ thuộc (dependency) của nó phải nằm bên trong gói archive. Thư mục làm việc mặc định của nó là gói đã cài đặt. Giá trị `cwd` tường minh có thể trỏ tới dữ liệu khả biến bên ngoài, nhưng không được đưa mã runtime hay các gói phụ thuộc từ một thư mục checkout phát triển vào lại. Một mục nhập `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật trình theo dõi (watcher).

Quá trình chuẩn bị chỉ xác minh mã nguồn mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết (topology) vẫn chưa được biết cho đến khi phần khai báo của nó khả dụng thông qua vòng đời ứng dụng thông thường; một bản nhập chưa phân giải được sẽ được báo cáo tường minh. Khi thay thế một bản phát hành đã chọn, các bước kiểm tra migration sẽ so sánh gói producer thực tế với các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được nhập sẽ bị từ chối trước khi có bất kỳ thay đổi nào về cấp phát (provisioning) hoặc đăng ký. Thao tác này cần các khai báo triển khai do producer thu thập và một owner từ xa tương thích; việc nhập cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy. Bản phát hành đã chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào trong số đó được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn kết artifact bản phát hành vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong artifact của một ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng đã ghim tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway là thành phần phục vụ các tệp của nó và stack không nên khởi chạy tiến trình web nào. Trình dựng bản phát hành (release builder) sẽ đính kèm artifact được tham chiếu, kiểm tra khai báo gắn kết (mount) và ghi lại mọi chương trình migration đã khai báo. Việc dựng bản phát hành consumer đầu tiên không yêu cầu phải có stack đang chạy hay bản cài đặt consumer nào sẵn có.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron sẽ xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc (read-only) tại `target`. Chẩn đoán stack trong CLI và Console sẽ chỉ rõ tên ứng dụng, dịch vụ và `target` vẫn đang chờ được chọn. Sơ đồ topology có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để gắn kết đầu ra bền vững (durable output) của nó với chính các byte đã được chấp nhận khi khởi chạy. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider khởi tạo. Điều này không thêm phụ thuộc vào Omnitron cho bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt nội bộ (private installation receipt). | Ghi nhận danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo không rõ nguồn gốc hoặc từ chối thao tác đòi hỏi thông tin này. |

Siêu dữ liệu (metadata) sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra ngoại lệ `RuntimeOriginVerificationError`. Những lỗi này không bao giờ chuyển thành trạng thái context không khả dụng (`unavailable`). Các tiến trình con của bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng một bản cài đặt đã kiểm tra. Môi trường phát triển bằng working tree vẫn giữ nguyên đường dẫn nạp thông thường.

Context đã xác minh bao gồm `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập vẫn giữ nguyên thông tin bản phát hành, manifest, archive, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng bản phát hành được chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành đã chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm lẫn là các bản triển khai xung đột nhau. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành lựa chọn đã xác nhận; các biên nhận khởi chạy cũ (legacy) giữ nguyên ý nghĩa ban đầu của chúng.
Các ứng dụng nhập từ xa vẫn chịu các giới hạn triển khai đã mô tả ở trên.

`ownerAttestation` có giá trị `null` một cách tường minh: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy từ process-owner hay quá trình xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn không được báo cáo. SDK của ứng dụng không thể tự thêm các khả năng mà owner không hỗ trợ.

Đối với một script đã biên dịch chạy độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu xử lý. Hàm này xác minh đúng điểm vào thực tế của script; các biến môi trường, Git HEAD của thư mục checkout mã nguồn và phiên bản gói không thể thay thế cho việc này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hay tiến trình. Việc phân tích cú pháp (parse) kiểm tra tính hợp lệ của sáu trường danh tính; nó không phê duyệt một artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với bộ thu thập dữ liệu (data collector), hãy ghi nhận (commit) một phiên thu nạp (ingestion session) với context này trước khi mở luồng dữ liệu bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý phía sau (downstream). Không gắn nhãn lại các dòng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime hiện tại của bộ tổng hợp (aggregator). Hãy giữ nguyên trạng thái tường minh cho những bằng chứng lịch sử bị thiếu.

### Đóng gói bản phát hành đặc thù cho dự án {#package-a-project-specific-release}

Sử dụng điểm vào headless `@omnitron-dev/omnitron/release-archive` khi một dự án cần thêm manifest có chữ ký riêng hoặc các native artifact. Đưa các tệp đã được phê duyệt vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi archive (archive writer) cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi (executable bit) và loại bỏ dấu thời gian (timestamp) của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) giúp bảo vệ bản phát hành hiện có khi hai trình dựng hoàn tất cùng một lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án. Commit dự án được chọn quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer. Controller sẽ phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ (archive) gốc với mã băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng và kiểm tra các tệp gói đã cài đặt. Không cần có một bản checkout Omnitron nằm cùng cấp. Các tệp lưu trữ phải chứa đầy đủ `gitHead`; những gói cũ hơn không có bằng chứng này sẽ không thể xác định commit framework của chúng. Thông tin xác thực registry thuộc về cấu hình trình quản lý gói, không nằm trong release manifest.
- **Các tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework cục bộ vào Git. Cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`. Trình build bản phát hành sẽ build độc lập commit đó từ nguồn đã chọn, so sánh nội dung gói với các tệp lưu trữ, kiểm tra mã băm SHA-512 trong lockfile của chúng và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ Git hay tên nhánh nào. Bản thân một manifest do dự án sử dụng tự viết ra không thể tự chứng minh nguồn gốc của gói.
- **Checkout được liên kết.** Để phát triển framework, hãy trỏ các liên kết workspace tới một bản checkout Omnitron duy nhất. Controller sẽ build các gói được liên kết từ bản clone sạch của nó. Việc trộn lẫn các gói framework được liên kết và gói từ registry sẽ làm bản build thất bại.

### Đọc kết quả build {#read-the-build-result}

Một manifest được giữ lại chỉ có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một dữ liệu kết quả gate và artifact đã được ghi nhận. `release build` chỉ thoát với mã **0** khi mọi bước kiểm tra được ghi nhận đều đạt và không có artifact nào thất bại, **1** khi có một bước kiểm tra hoặc artifact thất bại, và **2** khi các bước kiểm tra bị thiếu hoặc chưa hoàn tất (bao gồm `--skip-gates`, quá thời gian chờ và các bước kiểm tra bị ngắt). Lỗi thất bại được ưu tiên cao hơn các bước kiểm tra chưa hoàn tất. Các tín hiệu và ngoại lệ build xảy ra sớm hơn vẫn giữ nguyên mã thoát khác 0 thông thường.

Console đánh dấu một bản build không thành công là thất bại, hiển thị lý do cụ thể từ gate hoặc artifact, đồng thời giữ lại release ID, manifest, nhật ký và từng kết quả riêng lẻ để phục vụ chẩn đoán. Việc các bước kiểm tra khi build thành công không đồng nghĩa với việc được cấp quyền triển khai: các bước xét duyệt đích đến, nguồn, runtime, vai trò và vòng đời vẫn sẽ chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí repository và độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì API của nhà cung cấp lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng, bản sao (mirror) và repository cục bộ đều tuân theo cùng một giao ước. Repository của gói chính thức chỉ là giá trị mặc định được cung cấp bởi metadata của nó, không phải yêu cầu bắt buộc của nền tảng.

Giữ các giá trị mặc định của dự án bên cạnh các release gate hiện có trong `package.json` của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ dạng `refs/heads/...` yêu cầu chính xác commit đó phải thuộc nhánh tương ứng; một giá trị đầy đủ dạng `refs/tags/...` yêu cầu commit đó phải khớp với thẻ (tag) tương ứng. Việc bỏ qua trường này không ngầm hiểu là `main`. Cấu hình được đọc từ commit dự án đã chọn. Thứ tự lựa chọn tuân theo một trình tự duy nhất: tùy chọn ghi đè khi build, `omnitron.framework` đã commit, sau đó là metadata repository của gói framework đã khóa trong lockfile. Các gói cũ không có metadata repository sẽ sử dụng repository được khai báo trong gói builder. Quá trình phát triển dạng liên kết sử dụng bản checkout được liên kết trừ khi một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ sẽ báo lỗi ngay thay vì âm thầm chọn một nguồn khác.

Một tùy chọn ghi đè có chủ đích cho từng bản build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một SDK repository khác hoặc cung cấp bất kỳ ghi đè biến môi trường không rỗng nào đều yêu cầu một phiên quản trị viên hiện hành và một bản ghi ý định kiểm toán (audit intent) bền vững trước khi quá trình build bắt đầu. Các script nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của controller. Bản kiểm toán chỉ ghi lại tên các biến môi trường, không bao giờ ghi lại giá trị của chúng. Một đối tượng môi trường rỗng không được coi là ghi đè. Người vận hành vẫn có thể build các dự án đã đăng ký bằng các thiết lập nguồn đã commit và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập sẵn có của người dùng hệ điều hành gọi lệnh; quy trình xác thực môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các hệ thống tích hợp và biểu mẫu trên trình duyệt có thể xác thực cùng yêu cầu đó bằng hàm thuần túy `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả về giao ước `FrameworkSource` và từ chối các trường không xác định, các ref mơ hồ cũng như thông tin xác thực; nó không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản build thông thường không cần điền thêm trường nào. CLI và Console báo cáo repository, ref và commit chính xác đã chọn trong tiến trình build. Các tùy chọn ghi đè được ghi nhận cùng với yêu cầu build, và manifest kết quả giữ lại repository đã phân giải, commit chính xác cùng mọi ref bắt buộc. Console vô hiệu hóa tính năng ghi đè nếu không có quyền quản trị viên hiện hành hoặc khi một controller cũ hơn không báo cáo hỗ trợ; các controller đó giữ nguyên hành vi chọn nguồn trước đây của chúng. Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng chính cấu hình, cơ chế xác thực và HTTP client của pnpm. Workspace sạch được chọn sẽ cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng. Các registry theo scope, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như lệnh cài đặt đóng băng (frozen install). Quá trình xác minh tải xuống không bao giờ thực thi các hook vòng đời gói hay `.pnpmfile`. Các byte nén gốc phải khớp với mã SHA-512 đã commit trước khi nội dung bên trong chúng có thể xác lập danh tính gói.

Hãy chạy controller trong một môi trường thông thường không có các biến chuyển hướng repository/đối tượng Git như `GIT_DIR` hay `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn từ chối các biến ghi đè này vì chúng có thể làm thay đổi repository được kiểm tra. Trình thực thi bản phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ đòi hỏi phải xóa bớt khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường bị cắt giảm một phần không được coi là môi trường tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký cung cấp commit được chọn; không bắt buộc phải kết nối được tới dịch vụ lưu trữ dự án để clone các đầu vào cục bộ đó. Hãy chỉ định tường minh một SDK repository cục bộ khi commit của nó chỉ tồn tại trên máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản clone sạch, thực hiện cài đặt đóng băng và các gate đã khai báo, đồng thời xác minh nội dung tệp lưu trữ. Bắt buộc phải có các phần phụ thuộc đã được chuẩn bị sẵn hoặc một registry có thể truy cập được; việc chọn Git cục bộ không làm cho các gói đang thiếu trở nên sẵn có. Đối với một bản build hoàn toàn ngoại tuyến, hãy chuẩn bị trước các phần phụ thuộc đó và mọi dữ liệu mẫu (fixture) cho gate.

Trạng thái công khai nguồn là một quan sát tách biệt diễn ra tại thời điểm build. Một repository cục bộ có thể là đầu vào build hợp lệ mà không cần phải được đẩy lên kho lưu trữ từ xa. Lỗi mạng hoặc không truy xuất được phả hệ commit mang trạng thái **chưa được xác minh**, chứ không phải bằng chứng cho thấy commit đó chưa được công khai. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để xác nhận việc công khai. Chính sách `release.requireOnRemote` của stack quyết định xem việc xác nhận đã công khai lên kho từ xa có bắt buộc cho triển khai hay không. Khi bỏ qua hoặc đặt là `false`, việc công khai không phải là điều kiện tiên quyết; bản phát hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, bao gồm cả đối với các producer được nhập vào. Các tùy chọn ghi đè nguồn không bỏ qua gate, bước kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ phản ánh nơi một ứng dụng đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, phần phụ thuộc và các gate đã khai báo phải có sẵn trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` cho biết nguồn framework và số lượng gói. Dùng `--json` trên CLI để kiểm tra các phiên bản npm và mã băm toàn vẹn đã được ghi nhận. Trên một stack từ xa, bản phát hành từ registry yêu cầu một execution owner đã được xác minh và đích Node tương thích. SDK của ứng dụng vẫn giữ nguyên đồ thị gói đã đóng gói chính xác do producer xác định; nó không nhất thiết phải dùng chung commit SDK với owner. Chỉ riêng việc nâng cấp backend có thể vẫn để một owner cũ hơn tiếp tục quản lý các ứng dụng.

Quá trình xét duyệt bản phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH đã đăng ký, xác minh máy chủ và điểm cuối Netron riêng tư như quá trình cài đặt. Nó không suy đoán tính tương thích từ phiên bản daemon công khai hay đòi hỏi ứng dụng phải sử dụng SDK của controller. Đầu dò managed-owner từ xa hiện tại hỗ trợ các bản cài đặt Linux systemd; bản cài đặt cục bộ xác minh owner thường trú và tệp thực thi native trên máy chủ cục bộ. Việc thay đổi owner hoặc quyền cấp phép của controller sẽ làm bằng chứng mất hiệu lực. Một owner không khả dụng, đích chưa hoàn chỉnh hoặc daemon bị ghép cặp sẽ dẫn đến từ chối trước khi bất kỳ bước di trú hay khởi động lại ứng dụng nào diễn ra. Hãy khắc phục điều kiện đã nêu và lặp lại bước kiểm tra bản phát hành; việc thay đổi nhãn dấu build không tạo ra tính tương thích.

Ghim `--project-commit` để tái tạo lại một bản build. Đối với các nguồn được liên kết, `--omni-commit` chọn một bản sửa đổi. Đối với các gói từ registry, nó kiểm tra chính xác commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tĩnh (static bundle) cho môi trường gateway của stack đó. Quá trình triển khai giữ lại các thư mục build đang được mount bởi các gateway đang chạy và đã dừng, bao gồm cả các gateway cũ mount trực tiếp một bản build. Một liên kết `current-<project>-<stack>` bị thiếu không làm trỏ nhầm sang bản build khác: điểm mount gốc vẫn được bảo vệ khỏi quá trình dọn dẹp theo chính sách lưu giữ. Các tab trình duyệt hiện tại vẫn giữ được quyền truy cập vào các tài nguyên có mã băm nội dung của chúng khi một bản build mới hơn được phát hành.

`--keep-source` giữ lại các bản clone build sau khi thành công. `--skip-gates` ghi nhận các gate là chưa chạy; nó không tạo ra một bản phát hành đã xác minh phù hợp cho một stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace dưới dạng release gate, hãy khai báo tên script của chúng trong `package.json` của workspace. Ví dụ, đặt `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` khi cả hai script đều tồn tại. Mỗi script chạy tuần tự thông qua `pnpm run` theo thứ tự với thời hạn riêng cho từng gate (`1..1440` phút nguyên; các gate không được liệt kê mặc định là `120` phút và mỗi `GateOutcome` ghi nhận `timeoutMs`). Tên gate không xác định hoặc thời gian chờ nằm ngoài phạm vi cho phép sẽ làm cả bước xem trước và build thất bại, và trình build sẽ xác minh lại chính sách gate đã ghim trong Git cùng nội dung thân script trước mỗi gate. Một script thất bại hoặc bị ngắt sẽ khiến mọi gate đứng sau bị đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace. Một dự án cung cấp đồng thời cả danh sách này (hoặc `gateTimeoutMinutes`) lẫn `scripts/gates.mjs` sẽ không vượt qua bước xác thực.

Đọc kết quả các gate và danh sách artifact trước khi triển khai. Manifest mô tả những gì đã được build; nhật ký kiểm toán của daemon mô tả bản phát hành mà một stack đã tiếp nhận.

## Hiểu rõ những gì được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là một bản build được lưu trữ có thể
triển khai lên nhiều stack; việc build hoặc tải về không khởi chạy bất kỳ ứng
dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều mà bằng chứng xác lập |
| --- | --- |
| Release manifest | Các commit nguồn, build gate và artifact được đóng gói |
| Kiểm kê stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi audit `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì các probe đã đo lường, trên stack nào và vào thời điểm nào |
| Snapshot công bố Git | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới truy vấn origin đã khai báo |

Trong Console, chọn dự án và mở **Releases**. **Deployment state** liệt kê các
stack, vị trí phân bổ, số lượng ứng dụng đang chạy/đã cấu hình và lần triển
khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong phần chi
tiết release và chi tiết stack. Các liên kết stack và release kết nối những
chế độ xem này với nhau. Danh sách artifact đếm dung lượng lưu trữ trên
controller, trong phạm vi bộ lọc dự án đang chọn. Đây không phải là số lượng
triển khai đang hoạt động. **High host load** ghi nhận trường hợp tải trung bình
năm phút của máy chủ build vượt quá số lõi CPU khi các bước kiểm tra kết thúc;
kết quả của các gate vẫn được tách riêng.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã
cấu hình nhưng chỉ có stack từ xa đang chạy. Một release lịch sử nằm cạnh `test`
không chứng minh các tiến trình đó vẫn dùng bản build đó sau các lần cập nhật
về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh:
release ID, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời
gian xác minh đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch
release verified** khi mọi ứng dụng đang chạy được quan sát đều có bằng chứng
khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột
và release hỗn hợp vẫn được hiển thị rõ ràng. Biên nhận xác định artifact được
chấp nhận lúc khởi chạy; nó không kiểm tra liên tục mã nguồn đã được nạp vào bộ
nhớ. Không bao giờ suy luận danh tính khởi chạy từ bản ghi audit gần nhất, tên
thư mục hay dấu hiệu build-cache. Một node không thể kết nối hoặc một yêu cầu
kiểm kê thất bại vẫn giữ trạng thái chưa xác định, chứ không phải đã dừng hay
trống. Biên nhận khởi chạy tin cậy vào node, process owner của nó và hệ thống
tệp cục bộ; chúng không phải là chứng thực từ xa có chữ ký để chống lại máy chủ
bị xâm phạm hoặc tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId`
trong biên nhận của nó. Bộ đọc dùng chung yêu cầu hai giá trị này phải khớp
khi owner cung cấp generation. Điều này bao phủ các thread worker, process pool
và các ứng dụng chỉ chạy worker không có một PID chính duy nhất; `pid: null`
không có nghĩa là ứng dụng như vậy đã dừng. Việc thay thế tiến trình con sẽ làm
biên nhận hiện tại mất hiệu lực. Đối với các ứng dụng đã cài đặt, việc thay thế
tự động sẽ lặp lại quá trình xác minh tệp thực thi gốc và môi trường loader
trước khi tạo tiến trình mới. Khi tập thành viên ổn định, owner kiểm tra lại
release đã cài đặt và chỉ xác nhận đúng các tiến trình con của supervisor và
pool worker đang hoạt động được quan sát xuyên suốt lần kiểm tra đó. Một tệp bị
thay đổi, quá trình kiểm duyệt thất bại, worker bị thiếu hoặc lệnh dừng diễn ra
đồng thời sẽ giữ nguyên lý do ở trạng thái **unreported** một cách rõ ràng. Do
đó, việc tái chế worker thông thường có thể lấy lại biên nhận đã xác minh mà
không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước hoàn
thành một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng
(readiness) và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation lỗi thời hoặc sai định dạng không thể được cứu vãn bằng một PID
dương. Các owner cũ không có generation vẫn giữ cách đọc dựa trên PID; các ứng
dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner đã
cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật
backend không thể tự tạo ra bằng chứng bị thiếu này. Đối với các stack phân
tán, mỗi replica vật lý mang generation và biên nhận riêng; một hàng tổng hợp
không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` nghĩa là các
quan sát hiện có đủ để giải quyết báo cáo; `2` nghĩa là bằng chứng chưa đầy đủ,
bao gồm release hiện tại chưa được báo cáo hoặc lịch sử/kiểm kê không khả dụng;
`1` nghĩa là lệnh thất bại. Đầu ra JSON tách biệt `inventory`, `history` và
`runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn
giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng
`deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy dùng
**Inspect installed files** trên hàng Deployment state của stack, hoặc
`--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành
cho người xem; nó không bao giờ chạy trong quá trình thăm dò trạng thái và không
bao giờ khởi động lại ứng dụng. Node gắn kết lần đọc của mình với các quan sát
mới nhất từ owner về tiến trình, thời điểm khởi chạy và entry point, sau đó băm
các kho lưu trữ (archive) còn lưu giữ và bootstrap hiện tại. Controller đối
chiếu mã SHA-256 của archive **và số byte** với mọi manifest dự án phù hợp.

Kết quả tách biệt release nền còn lưu giữ với các thay đổi đã cài đặt. Một
bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng
thái **modified**. Các artifact được tái sử dụng có thể khớp với nhiều release:
tất cả ứng viên đều hiển thị rõ là không rõ ràng (ambiguous). Một bootstrap khớp
chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đang nạp vẫn chưa
được chứng minh. Quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy.
Các archive bị thiếu, backend node không được hỗ trợ, build stamp không khả
dụng, lỗi catalog và các thay đổi xảy ra trong lúc kiểm tra đều được giữ hiển
thị rõ ràng, thay vì trở thành một kết quả khớp giả. JSON bổ sung một tập hợp
`installed` riêng biệt mà không làm thay đổi `runningRelease`; các thay đổi, sự
mơ hồ hoặc kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra có giới hạn: một lần quét cho mỗi node, tối đa 32 handle ứng
dụng, tám archive cho mỗi bản cài đặt, 512 MiB cho mỗi archive và 2 GiB dữ liệu
archive đầu vào cho mỗi node. Các tiến trình con xử lý archive có thời hạn 10
giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm
tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo bất kỳ node nào bị loại
trừ do hết ngân sách thời gian. Các bản cài đặt lớn hơn hoặc thiếu mã nguồn đòi
hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không chấp nhận bất kỳ đường
dẫn tệp, biến môi trường hay nội dung archive nào từ người xem.

Nhãn trung tính **History: test** nghĩa là một lần triển khai đã được ghi nhận.
**Git: publication recorded** nghĩa là manifest đã ghi nhận kết quả công bố mã
nguồn hợp lệ. **Git: unpublished source** nghĩa là nó ghi nhận kết quả âm tính,
bao gồm trường hợp mã nguồn cục bộ tường minh. **Git: unverified** nghĩa là
trình build không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng mã
nguồn, không phải việc thực thi trên localhost, trạng thái tải lên kho artifact
hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh và thẻ hiện tại của origin đã khai báo.
Chỉ riêng các remote ref được lưu đệm không thể xác lập việc công bố. Các
manifest cũ hơn vẫn giữ quan sát theo dõi từ xa yếu hơn do trình build của chúng
tạo ra; việc nâng cấp Console không củng cố hay viết lại các biên nhận đó. Hãy
build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có
tiếp tục đánh giá kết quả đã ghi nhận để một lần nâng cấp không âm thầm làm mất
hiệu lực các release đã ghim hoặc các bản rollback.

Các cấu hình được nhập vào vẫn giữ nguyên runtime namespace của chúng. Trạng
thái triển khai kết hợp namespace đó với project/stack chuẩn tắc và chọn bản ghi
mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn là trạng
thái chưa chắc chắn rõ ràng; không cần đăng ký thêm dự án nào.

Entry point an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading`
xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và
`readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit
hiện có mà không cấp phát, khởi chạy, dừng hay triển khai bất kỳ thứ gì.

## Danh tính phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các override `file:` và `link:` tương đối được phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các phụ thuộc bắc cầu (transitive dependency). Dùng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các archive đã commit.

Bundle cục bộ mang theo các gói workspace và các override archive `file:` cục bộ.
Nó yêu cầu pnpm cung cấp các override hiệu lực, xác thực tên gói của từng
archive, và ghi nhận phiên bản cùng SHA-256 của nó vào `BUNDLE.json`. Đích đến
sẽ cài đặt đúng những byte đó. Một archive bị thiếu hoặc nằm ngoài workspace
nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao
được xác minh lại một lần nữa trước khi hoàn tất bundle; việc thay đổi một
archive trong lúc đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình
phân giải và các lockfile cũng tham gia vào build cache của ứng dụng, bao gồm cả
các lần thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn dùng cùng một override như các bên
tiêu thụ bắc cầu. Các override phiên bản trên registry cũng được giữ lại. Các
tệp nhị phân đặc thù theo nền tảng được cài đặt trên máy đích; cây
`node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất
bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ
override archive cục bộ, và xác minh một bản cài đặt sạch trước khi triển khai.

### Xác minh phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một đợt phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên
bản chính xác với mã SHA-512 đã lưu của bên xuất bản. Một lượt tải lên đã được
chấp nhận, một thẻ phân phối (distribution tag) và một tarball có thể tải xuống
có thể trở nên khả dụng ở các thời điểm khác nhau. Hãy tải xuống theo tên gói
và phiên bản chính xác từ một cache sạch để kiểm tra đúng chỉ mục giống như khi
cài đặt. Nếu lần đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên,
hãy giữ nguyên biên nhận gốc và thử đọc lại khi chỉ mục của registry được cập
nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Đối chiếu mã SHA-512 của các byte đã tải về với cả tính toàn vẹn trên registry
và biên nhận chuẩn bị (Omnitron 0.4.46 ghim Xec `0.13.11` và Kysera `0.10.8`).
Khi toàn bộ lô khớp nhau, hãy cập nhật đồng thời các manifest và lockfile. Giữ
mọi ngoại lệ về độ tuổi phát hành tối thiểu (minimum-release-age) giới hạn ở một
phiên bản gói chính xác đã được xác minh. Chạy hai bản build từ các bản checkout
sạch riêng biệt với cùng tệp thực thi Node, phiên bản pnpm và mục tiêu. Đối chiếu
runtime, các archive ứng dụng và tài nguyên tĩnh, sau đó kiểm thử khả năng tiếp
nhận các archive kết quả trên runtime đích. Các đăng ký release đang hoạt động
vẫn tiếp tục tham chiếu đến các digest gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace của dự án hoặc chạy
`omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ
xa sẽ gán một operation ID cho việc cấp phát và phân phối trên các node của nó.
Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã
chọn. Hai stack dùng chung máy chủ và tên ứng dụng vẫn có các quan sát riêng
biệt. Báo cáo mới nhất cho mỗi stack, node và ứng dụng được lưu trong bộ nhớ
của controller. Một controller phiên bản cũ hơn có thể cung cấp báo cáo không
có danh tính workspace. Console giữ các báo cáo đó phía sau một nút điều khiển
tường minh. Dùng **Audit** để xem các lần khởi chạy đã ghi nhận và **Releases**
để xem bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn liên kết {#validate-linked-source-checkouts}

Các ứng dụng phát triển có thể dùng chung một bản checkout Omnitron ngang hàng.
Trình build release tái tạo bố cục tương đối đó bằng các bản clone sạch từ các
commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng cơ chế xác thực thông qua
entry point chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối nhiều thư mục gốc mã nguồn bên ngoài, các đích không
thuộc workspace và các bố cục thoát ra khỏi thư mục build cô lập. Công cụ cũng
phải kiểm tra rằng các liên kết đã cài đặt và các package manifest thực sự tồn
tại. Các phụ thuộc đã xuất bản không cần bố cục checkout ngang hàng. Không thay
thế phép xác thực này bằng một số lượng liên kết cho phép: việc thêm một mô-đun
framework không làm thay đổi khả năng tái tạo của bố cục.

Khi xác minh lockfile tiền nhiệm đã được vá trong lần chuyển đổi registry có
phạm vi đầu tiên, `@omnitron-dev/omnitron/source-layout` cũng xuất ra
`previousPrismLayout(lockfile, selector, digest)` (yêu cầu một bộ chọn
`'@omnitron-dev/prism@<semver>'` chính xác và digest SHA-256 64 ký tự hex khớp
với `patchedDependencies` của lockfile và `patch_hash` của mọi snapshot Prism).
`readReleaseGraph` và `readFrameworkLayout` tiếp tục từ chối mọi bản vá
`@omnitron-dev/*` cục bộ trên các release ứng viên.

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

Bản chứng thực ghi lại những gì các probe đã đo lường về một bản phát hành trên một stack được chỉ định.
Việc build thành công tự thân nó không chứng minh được rằng ứng dụng đã triển khai đang hoạt động.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị sẵn các probe của chính bản phát hành trên node của stack và chạy chúng
theo hợp đồng thuê triển khai (deployment lease) của stack đó. Dự án tự cung cấp phần triển khai probe của mình.
Daemon ghi lại kết quả và nguồn gốc xuất xứ của mã nguồn probe.

Để gửi kết quả đã thu thập sẵn thay cho việc chạy trực tiếp:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới của bản chứng thực
so với lịch sử triển khai. Kết quả probe thất bại đã ghi nhận vẫn là thất bại;
việc lưu trữ kết quả không biến nó thành cổng kiểm tra đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực của nó
trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull kiểm tra bản phát hành nhận được trước khi cung cấp nó ở cục bộ.
`--root <dir>` thay đổi thư mục gốc phát hành cục bộ. `push --repair` ghi lại các đối tượng
khi kho lưu trữ bị phát hiện hư hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên build node {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với địa chỉ loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một tuyến SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các build job và Console đều sử dụng cùng một cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Giữ nguyên trạng thái tắt đối với phiên shell, agent forwarding, PTY và remote forwarding. Khóa riêng tư được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến này, hãy xác minh dấu vân tay máy chủ SSH thông qua đăng ký node hoặc một kênh đáng tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn quyền ghi (writer) vào các đối tượng thuộc dự án của nó và chỉ cấp cho quyền đọc (reader) phạm vi truy cập cần thiết để tải về các bản phát hành đã được xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã cấu hình. Thao tác kiểm tra này đọc thông tin từ cấu hình. Hãy xác nhận khả năng truyền tải thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo (pull) nó trên một máy chủ khác và so sánh mã băm SHA-256 của chỉ mục (index). Tuyến SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Việc lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên những máy khác nhau trỏ tới các dịch vụ tách biệt trừ khi tuyến chuyển tiếp được cấu hình. Hãy nâng cấp tất cả client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi các chỉ mục định dạng 2 (format 2) vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các bên tiêu thụ của dự án đó. Cấp cho bên ghi quyền PUT và GET có điều kiện trên các đối tượng thuộc dự án của họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc thực tế. Bên đọc phải không thể ghi, builder phải không thể ghi vào tiền tố của dự án khác, và yêu cầu GET ẩn danh đối với một chỉ mục đã biết phải thất bại. So sánh mã băm chỉ mục thực tế và các byte của tệp lưu trữ sau khi pull trên từng máy chủ tham gia cũng như sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và chuyển tiếp ngược, agent forwarding, X11 cũng như cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho từng node và đảm bảo tài khoản có thể đọc các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` đang có hiệu lực, đồng thời kiểm thử một đích được phép và một đích bị từ chối. Lưu trữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với các thao tác ghi có điều kiện. Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi unsigned-trailer giả mạo trong những điều kiện được nêu trong khuyến cáo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không tự xác minh chữ ký của yêu cầu. [Khuyến cáo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune báo cáo những gì nó sẽ xóa. Qua RPC (`OmnitronRelease.prune`)
và trong Console tại **Releases → Prune**, thao tác xóa yêu cầu mã băm `review` dạng hex 64 ký tự
do bản xem trước trả về (`apply: true` kiểu cũ bị từ chối) và hỗ trợ
giới hạn phạm vi theo từng dự án. Quá trình dọn dẹp được áp dụng sẽ bảo vệ các bản phát hành được nêu trong bản ghi
triển khai mới nhất và các lựa chọn stack đang hoạt động (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, cùng bằng chứng
của worker hoặc consumer). Nếu lịch sử đó không khả dụng
hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp áp dụng thông thường sẽ từ chối thực hiện. Cơ chế
bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact
phục hồi và điều tra các lượt triển khai ngoài luồng trước khi xóa.

Giữ lại artifact chỉ là một phần của quá trình khôi phục. Ứng dụng trước đó
vẫn phải tương thích với schema hiện tại. Xem
[Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và công cụ tài khoản thuộc về kho mã nguồn
của ứng dụng. Omnitron cung cấp lớp truyền tải node, điều phối triển khai và
địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Không gian tên (namespace)
lấy từ tên dự án đã đăng ký, viết hoa và thay thế các dấu câu
bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án
có tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các
container của nó sử dụng một tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư tiếp tục đóng vai trò môi trường kiểm thử tích hợp
mà không làm danh tính của nó trở thành một phần của framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và
`StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`.
Đây là một điểm đầu vào dành cho máy chủ/CLI: không đưa nó vào các bundle trình duyệt và để
daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. Các pipeline CLI và Console thông thường
vẫn là giao diện chính để chạy và theo dõi các lượt triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị xong bản build. Để biết liệu nó
có đồng thời kích hoạt đúng ứng dụng dự kiến hay không, hãy kiểm tra riêng biệt đích đã lưu và
biên nhận thực thi. Các hàm trợ giúp trong
`@omnitron-dev/omnitron/deployment-target` giải đáp ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải tuyến đích dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện duy nhất không có thử lại hay phụ thuộc. Đích này ràng buộc dự án, stack, ID node, commit của operator, phiên bản sửa đổi (revision) và mã băm artifact. Node phải khớp với bước đó. |
| Đây có phải yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID lượt chạy và ID Pipeline, revision định nghĩa kỳ vọng, đích và mã băm rà soát tùy chọn. Một lượt chạy có tham số hóa không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu trạng thái thành công cho cả lượt chạy lẫn bước Xec đơn lẻ, mã thoát bằng 0 và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` khớp tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi (scoped discovery).
Hàm này loại bỏ các hàng không liên quan từ những controller cũ vốn bỏ qua phạm vi.
Một tuyến đã lưu không cấp quyền hạn nào. Đối với trạng thái tiến trình hiện tại, hãy xem
[bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact của controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai tách biệt |
| `omnitron release show <id>` | Kiểm tra các commit, cổng kiểm tra và artifact |
| `omnitron release attest <id>` | Ghi nhận kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm hỏng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng được định danh theo phiên bản gói và mã băm (digest) của artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Lỗi truyền tải, xác thực tệp lưu trữ (archive) hoặc kiểm tra đích đều giữ nguyên các tệp ứng dụng hiện có. Các bản phát hành đã kiểm tra (checked releases) không bao giờ cài đặt gói khi vừa tới nơi. Đường dẫn bundle phát triển kế thừa (legacy development bundle) tường minh có các bước kiểm tra cài đặt và engine riêng biệt; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm tra bị từ chối.

Biên nhận cài đặt (installation receipt) ghi lại SDK và payload không thay đổi của ứng dụng, danh tính producer và consumer, đích thực thi chính xác và liên kết với chủ sở hữu vật lý (physical owner). Việc tái sử dụng biên nhận của chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Bước chuẩn bị không đánh giá (evaluate) mô-đun ứng dụng. Một mục đã cài đặt phải vượt qua bước kiểm tra biên nhận trước khi thực hiện kiểm tra nội quan lúc khởi tạo (bootstrap introspection) hoặc chạy script; biên nhận bị thiếu hoặc bị sửa đổi không thể âm thầm biến nó thành ứng dụng phát triển.

Đối với mỗi nút (node), tất cả các artifact được chọn phải cài đặt và migrate thành công trước khi công bố các định nghĩa khởi động (boot definitions) mới. Nếu một bước chuẩn bị thất bại, không có ứng viên nào trên nút đó được kích hoạt. Các bước migration thành công trước đó có thể đã được commit: đây không phải là một giao dịch (transaction) xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình công bố giữ nguyên định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp máy chủ (host-upgrade contract) tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử (atomic file replacement). Một bản chụp đăng ký (registration snapshot) riêng tư trên nút hỗ trợ khôi phục cấu hình trước đó sau khi công bố hoặc đăng ký thất bại. Quá trình công bố nhiều tệp có thể bị gián đoạn; bước kiểm tra trước (preflight) của nâng cấp máy chủ sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được rollback; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Build trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi (revision) A trong khi nhánh đã công bố của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt đối tượng `publishedSource` bên dưới `builder` trong một chính sách (policy) riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác là hậu duệ của A. Ref theo dõi từ xa cục bộ (remote-tracking ref) và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | Chuỗi SHA-256 chữ thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Issuer sẽ build một bản chụp (snapshot) sạch từ ref theo dõi đã được xác minh, giữ nguyên bản checkout đã đăng ký và các phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối (dispatch) đều sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho việc rà soát, chuẩn bị, kích hoạt và đối soát sau khi bị mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định khác.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc bàn giao backend (backend handoff), hãy xác minh riêng mọi [biên nhận mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử có chọn lọc, build trên issuer và bundle ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử có chọn lọc:** xem trước những cổng kiểm thử (test gates) nào một bản build sẽ chạy tại một bản sửa đổi được ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (việc truyền `--test-scope <digest>` được trả về sẽ ràng buộc bản build với đúng lựa chọn đó; lưu ý rằng các bản shallow clone không có lịch sử `--test-base` sẽ không thể chứng minh tập hợp bị ảnh hưởng). Các dự án triển khai cổng chọn lọc cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact từ producer cũng có thể thực thi bắt buộc `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Build trên issuer và bundle registry ngoại tuyến:** ủy quyền việc build bản phát hành cho một nút issuer đã đăng ký bằng lệnh `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch build bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản build trên issuer Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp một bản sao ngoại tuyến (offline mirror) đã được xác minh thông qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` native:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản build web tĩnh lẫn `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact native.
- **Áp dụng SDK được vendor và chuẩn bị rollback:** đóng gói vendor một bản sửa đổi Omnitron sạch
  bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng thông qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một stack consumer sang bản phát hành SDK registry mới, hãy chuẩn bị
  bản chụp rollback của nó bằng `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn ngừa `ChunkLoadError` khi người dùng vẫn giữ các tab đang mở xuyên suốt các đợt triển khai frontend, hãy giữ lại các tài nguyên có mã băm trước đó trong nhóm tài nguyên bất biến (immutable asset pool) của máy chủ tại `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256 cho toàn bộ thư mục. Quá trình công bố sẽ từ chối các xung đột URL có nội dung byte khác nhau, ghi lại một manifest đang chờ bền vững (durable pending manifest) để phục hồi sau sự cố, và trả về phản hồi `404` thực sự kèm `Cache-Control: no-store` cho các tài nguyên không tồn tại (không bao giờ trả về HTML dự phòng của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward` (giới hạn theo chủ sở hữu), `immutableAssetsRoot(owner)`, `publishLocalAssets` và `verifyLocalAssets` (`LocalAssetProof`) từ `@omnitron-dev/omnitron/operations`.

### Dàn dựng gateway trong khi trang cũ đang phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu dàn dựng (staging) trong lần bàn giao Files **đầu tiên**. Từ một bản checkout controller đã build cùng với chính sách ứng dụng đã được rà soát, hãy dừng lại ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động trực tiếp. Một bước chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển đổi `preserve` kiểm tra hạ tầng đang chạy cùng các cây nguồn và cây đích đã được rà soát. Quá trình hoàn nguyên (return) cũng kiểm tra thế hệ (generation) đã chọn.

Nếu bản phát hành thay đổi một mô-đun OpenResty hiện có, cả hai phía (peers) đều phải hỗ trợ `--stage-gateway-lua`. Hãy đưa tùy chọn này đi kèm với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644` được phép thay đổi trong cây thư mục được mount. Thư mục đó phải tiếp tục được mount ở chế độ chỉ đọc trong cùng container gateway.

Trong trạng thái dừng giữ nguyên hạ tầng (retained stop), phía nhận sẽ xác minh các byte được mount, kiểm tra cấu hình và cho phép một lần tải lại (reload) sau khi xác thực. Nó phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình master. Cơ chế cách ly bảo trì gateway (maintenance fencing) sử dụng Redis Lua compare-and-set trên các khóa triển khai (deploy) và thông báo (notice), đồng thời cả nâng cấp máy chủ lẫn triển khai ứng dụng đều xác minh `/` và `/api/main/health` (yêu cầu JSON `status: "online"` và từ chối HTML dự phòng của SPA) dưới cùng một thế hệ gateway và probe token. Việc điều phối triển khai ứng dụng sử dụng `OmnitronProject.dispatchReviewedRelease` (ràng buộc bộ đếm lượt thử dùng một lần trên controller để đợt điều phối bị gián đoạn có thể tiếp tục lại một lần một cách an toàn, yêu cầu 3 lần quan sát trạng thái khỏe mạnh mới cách nhau ít nhất 5 giây và xác minh `builder.sdk` cùng các handle của worker pool); các đợt triển khai Linux không cần giám sát (unattended) cũng có thể được điều khiển qua `pnpm exec xec update deploy <policy>`. Nếu thiếu phản hồi hoặc các worker bị sai lệch, hãy giữ lại cả hai bản build, bản ghi dừng và nhật ký của phía nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại (reload).

Nếu một lần tải lên gateway trực tiếp bị từ chối trước khi công bố, CLI phía nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và giữ nguyên nhật ký phía nhận mà không sửa đổi bộ chọn đang chạy (live selector) hay các ứng dụng đang hoạt động. Cả controller và CLI phía nhận đều có thể rà soát một lần thử lại chỉ dành cho nội dung tĩnh (static-only retry):

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi rà soát và thử lại; Xec sẽ khôi phục các đầu vào dàn dựng ban đầu từ nhật ký chuẩn bị. Bước rà soát sẽ xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên phía nhận, bộ chọn đang chạy và bằng chứng từ chối (giao thức 1 kiểm tra gói tải lên bị từ chối duy nhất chưa bị chạm tới khớp về kích thước archive và SHA-256; giao thức 2 xác minh con dấu từ chối có kiểu dữ liệu rõ ràng). Việc thử lại chỉ dàn dựng cây tĩnh mà không cài đặt lại ứng dụng, không chuyển đổi bộ chọn hoặc tải lại gateway.

Đối với một stack cây làm việc cục bộ (local working-tree) có các container được giữ lại, hãy xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để rà soát và chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các Git commit và các tệp đang được mount trực tiếp. Sau khi khởi động nguội (cold boot) trên một stack cục bộ đã tắt mà không có trình giám sát hạ tầng đang hoạt động, trước tiên hãy rà soát các container được giữ lại bằng `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này đánh dấu `coldGateway: true` và yêu cầu `--review <digest>` tường minh để ghi lại `retainedGatewaySha256`), sau đó chạy `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Việc xác nhận gateway nguội sẽ giữ các ứng dụng ở trạng thái dừng (`savedStart: null`, `launch: "separate-review-required"`) và không cấp quyền khởi chạy, cập nhật SDK, sao lưu hoặc migration cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến. Chọn một ID nút hoặc `--local` và cung cấp `--request` cùng với chủ sở hữu và danh mục nguồn đã được ghim. Biên nhận sẽ báo cáo các tệp được thêm mới và được tái sử dụng. Điều này giúp giữ cho các chunk có mã băm cũ luôn khả dụng với trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh phía nhận ẩn được chạy dưới tài khoản dịch vụ đã đăng ký với bộ mô tả tệp lưu trữ (archive descriptor) riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi công bố: `omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa (lock directory) riêng tư, `omnitron fleet receive-static` truyền luồng và xác thực archive qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một đợt công bố đã được phê duyệt. Hãy chạy quy trình triển khai đã được rà soát thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Đối với các migration PostgreSQL dạng bổ sung (additive) đòi hỏi dàn dựng một bản phát hành hoàn nguyên cùng SDK tương thích (`xec recovery-handlers`), xác minh các chương trình migration registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL đã đăng ký (`xec migrate-release`), hãy xem [Migration PostgreSQL bổ sung đã được rà soát](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước một đợt nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ tải từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ (stale) sẽ làm bước kiểm tra trước thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp Systemd bảo toàn liên kết runtime của unit đã ghi nhận. Các kiểm tra tình trạng đặc thù của ứng dụng phải vượt qua sau khi khôi phục.

Các nút mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên phạm vi toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor có phạm vi tường minh khi nâng cấp một máy chủ đang chạy các phần mềm khác.
