---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Bản phát hành và xác minh"
description: "Xây dựng từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên stack và duy trì lộ trình khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# Bản phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc xây dựng artifact khỏi việc triển khai nó. Một bản phát hành
ghi lại **commit dự án** và **commit Omnitron** được dùng để xây dựng các ứng dụng của nó.
Quá trình build chạy trong các bản clone sạch và lưu trữ các gate, artifact
cùng manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cung cấp cho build runner một reader riêng biệt. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong pnpm catalog của bạn và lockfile registry
tương ứng. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook
nhỏ cho repository tiêu thụ. Hãy commit hook đó cùng lockfile đã cập nhật của nó.
Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng.
Từ workspace tiêu thụ:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các package đã chọn và xác minh quá trình phân giải vật lý của chúng
trên các importer trong workspace. Một profile riêng tư dưới `.omnitron/dev-sdk` cung cấp
các phần ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE.
Hãy giữ lệnh này chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn,
chờ các bản build thành công, sau đó làm mới các ứng dụng đang trực tuyến bị ảnh hưởng có
chính sách watch được bật trong stack cục bộ được chỉ định. Một frontend Vite có thể phục vụ
các module đã build của các package được chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack`
để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt profile
một cách riêng biệt. Tiếp tục lại bằng `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên,
nhưng trình theo dõi (watcher) là một tiến trình tiền cảnh (foreground): nó sẽ dừng khi lệnh đó thoát.

Việc thay đổi lựa chọn trước tiên sẽ giữ lại bản cài đặt dependency và các kết quả build
hiện tại trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu
cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK
trước đó mà không cần build lại hoặc phân giải lại dependency. Đặt cache
trên một phân vùng phát triển có đủ dung lượng cho số byte được giữ lại đã báo cáo.
Một lần build lại chạy một lần (one-shot) tường minh hoặc một lần khởi động đã được xem xét cũng giữ lại bản sao khôi phục
khi lựa chọn đã ở trạng thái hoạt động. Một lần khớp Turbo cache vẫn có thể thay thế các tệp
trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK đều nêu tên pha tiếp theo và
cung cấp thời lượng của pha vừa hoàn thành cùng với tổng thời gian đã trôi qua.
Bước kiểm kê (Inventory) đo lường các tệp đã chọn. Bước lưu giữ (Retention) sao chép chúng và kiểm tra
các bản sao. Bước xác minh (Verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục.
Số MiB được báo cáo bao gồm cả các dependency và các đầu ra được tạo sinh.

Các thao tác đọc tệp, kiểm tra đầu vào, băm biên nhận, xác minh lưu trữ và sao chép
độc lập chạy với mức độ đồng thời có giới hạn (sao chép song song các cây thư mục đồng cấp qua các
luồng dùng chung, băm trên worker-thread có thể hủy cho các cây không tầm thường, và một hạn mức
file descriptor dùng chung trong quá trình xác minh lưu trữ framework đã cài đặt). Các dòng
tiến trình báo cáo số tệp thông thường, symbolic link đã hoàn thành và số MiB logic tối đa
một lần mỗi 2 giây trong pha `retain` và một lần tại `verify` (tính theo byte logic
bao gồm các ứng viên cache bị loại bỏ và các tệp đã clone, không phải dung lượng đĩa
vật lý). Bằng chứng ghi lại nội dung, quyền (mode) và symbolic link theo thứ tự
tất định. Nếu việc sao chép thất bại, mọi trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục
staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lần ghi bị gián đoạn
mà không thể xác định được quyền sở hữu. Hãy dừng các tiến trình tiêu thụ mã nguồn trước khi khôi phục; một
lần hết thời gian chờ (timeout) không phải là bằng chứng cho thấy trình ghi cũ đã dừng.

Đối với một stack working-tree đã dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng
cuối cùng của nó vẫn giữ lại hạ tầng. Nhận một đánh giá khởi động mới trên trạng thái
đã dừng đó, sau đó truyền digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ
ứng dụng được xác nhận đầu tiên sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị
mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý
HMR của riêng chúng (`watch: false`) được báo cáo riêng biệt. Thêm `--no-watch` để thực hiện
một lần khởi động đơn lẻ đã được xem xét.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh.
Thêm `--explain` để chẩn đoán ngoại tuyến nhằm so sánh metadata của registry cục bộ,
revision/tree của bản checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và
`previous.identity` (xác định các biên nhận macOS cũ hơn là
`device-changed-without-uuid` — các biên nhận macOS mới ràng buộc APFS volume UUID + inode
để các lần mount lại vẫn có thể xác minh được, và `verifyPreparedRegistryInputs` hỗ trợ
di trú khỏi các biên nhận theo số thiết bị cũ) mà không cần liên hệ với execution
owner (`admission: "not-checked"`).
Thêm `--stack dev` để kiểm tra các biên nhận hiện có với các thế hệ hiện tại của owner,
bao gồm các chuỗi cập nhật runtime `local-sync` đã được chấp nhận và được xác minh
thông qua đường cơ sở `registrySdk` chỉ đọc được ghi lại trong quá trình chuẩn bị runtime
cục bộ đã xem xét (cơ chế này phân giải ranh giới `registeredPath` được liên kết tới
`root` vật lý của nó và không bao giờ làm thay đổi biên nhận cài đặt hay cấp phép cho việc
chọn/khôi phục SDK).
Để xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi giới hạn trong các
`staticCheckoutFiles` đã khai báo) trên một SDK registry đã được chấp nhận và không đổi mà không chạm vào
các stack khác, hãy chạy
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(hoặc `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Các revision repository tiêu thụ trong `sdk reattest` và các bước chuyển đổi SDK chấp nhận đầy đủ
Git object ID chữ thường ở dạng **SHA-1 (40 hex)** hoặc **SHA-256 (64 hex)**
khớp với `--show-object-format=storage` — các hash viết tắt và tag sẽ bị
từ chối, cả hai bản checkout trong một lần chuyển đổi hoặc đánh giá tĩnh phải dùng cùng một
định dạng object của consumer, và các revision framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) vẫn giữ nguyên SHA-1 40 ký tự.
Khi kiểm tra các dự án cục bộ ngang hàng có ghim một phiên bản pnpm khác trong quá trình chạy
`sdk registry --prepare/--check/--review`, hãy đặt `OMNITRON_SDK_INSPECTION_PNPM` thành
đường dẫn tuyệt đối tới tệp thực thi pnpm. Trong lần chuyển đổi registry theo phạm vi **đầu tiên**
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` với
`--prepare` hoặc `--prepared --start-stopped` và chưa có biên nhận khởi chạy SDK trước đó),
trình lập kế hoạch có thể giữ lại một bản vá `@omnitron-dev/prism@<semver>` đã commit chính xác
tại `patches/<name>.patch` (Git blob thông thường `<= 1 MiB`, được tham chiếu bởi
`pnpm-workspace.yaml` và được ghim bằng SHA-256 trong lockfile) để phục vụ rollback sau khi
xác minh nghiêm ngặt trong bộ nhớ các thay thế văn bản LF chính xác trên tối đa 16
tệp `dist/**/*.js` / `dist/**/*.d.ts` (tổng `<= 8 MiB`); bản vá đã xác minh
sẽ xuất hiện dưới `plan.before.rollbackPatch` (được bao phủ bởi review digest), trong khi
bản phát hành ứng viên phải chuyển sang một phiên bản `@omnitron-dev/prism` và
commit framework khác mà **không có** bất kỳ bản vá `@omnitron-dev/*` nào. Xem
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Sau khi dừng các ứng dụng đang sử dụng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các package npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và SHA-512 khớp với registry lockfile đã đóng băng. |
| Các bản lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob lưu trữ, mã băm lockfile, tệp package đã cài đặt và các dependency bắc cầu của framework đều khớp. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` cùng repository mã nguồn để tái lập. Trình build sẽ kiểm tra các bản lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Xây dựng lại một artifact {#rebuilding-an-artifact}

Một bản build có mục tiêu sẽ phân giải cùng các tên stack như daemon. Nó đọc
`omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch,
sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra
xung đột tên. Việc chọn artifact, các chương trình di trú cơ sở dữ liệu và tài nguyên tĩnh
gateway đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình build
clone toàn bộ repository tại commit đã chọn và đọc cấu hình này
từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml`
đã commit gần nhất ngược lên đến thư mục gốc của repository. Thư mục chứa lockfile đó quản lý
việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể
dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong
`project.directory`.

Khai báo `@omnitron-dev/titan` làm runtime dependency của mọi ứng dụng
khởi tạo (bootstrap). Trong quá trình đóng gói, trình build phân giải entry point công khai của nó
bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi
workspace cha sẽ không vượt qua bước kiểm tra này trước khi bản lưu trữ được ghi.

Build từ các commit dự án và framework sạch với các lockfile đã check-in cùng
trình quản lý gói đã ghim của chúng. Dấu thời gian build trong một package framework sạch là
thời gian commit; bản ghi phát hành ghi lại thời điểm quá trình build thực sự chạy. Một bản xuất
mã nguồn không có metadata Git có thể cung cấp `SOURCE_DATE_EPOCH` theo đơn vị giây Unix nguyên
cho dấu thời gian build. CI so sánh mã SHA-256 của hai bản lưu trữ được biên dịch và
đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi
sẽ làm thay đổi mã băm.

Các mã băm lưu trữ giống nhau xác nhận các byte được phân phối là như nhau. Tự bản thân chúng không xác định
một tiến trình đang chạy, hay chứng minh rằng các dependency native được build cho macOS sẽ chạy trên
Linux. Hãy sử dụng biên nhận khởi chạy và runtime của đích đến khi kiểm tra một stack.

### Chọn nơi lưu trữ bản build {#choose-build-storage}

Trình build native, danh mục bản phát hành, công cụ kiểm tra artifact và dọn dẹp đều dùng
chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm tại
`$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong
môi trường của cả controller và CLI để đặt các bản checkout mã nguồn,
dependency build đã cài đặt, nhật ký và artifact lên một ổ đĩa chuyên dụng.

Trước tiên, hãy tạo các thư mục trên ổ đĩa build đã được mount. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng
sẽ làm thao tác thất bại; Omnitron không tự tạo đường dẫn mount thay thế hay dự phòng
về ổ đĩa hệ thống. Các đầu ra build tạm thời sử dụng một thư mục riêng tư duy nhất
dưới thư mục tạm gốc của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows).
Mỗi tiến trình con nhận thư mục riêng tư đó; khi hoàn thành bình thường, thất bại hay
hủy bỏ thì thư mục này đều bị xóa. Việc chấm dứt đột ngột tiến trình build có thể để lại
dữ liệu nháp. Hãy giữ đường dẫn thư mục tạm gốc ngắn gọn khi các bài kiểm thử tạo Unix
socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm thời.

Việc lựa chọn nơi lưu trữ thuộc về máy chủ. Các ghi đè biến môi trường theo từng bản build không thể
thay đổi các đường dẫn này. Việc thay đổi thư mục không tự di trú danh mục hiện có:
hãy bảo toàn các artifact và đăng ký của nó, đồng thời điều phối mọi hoạt động di chuyển với
các bản build và triển khai đang chạy. Một controller đang chạy phải nhận cùng
thiết lập đó thông qua quá trình kích hoạt thông thường đã được xem xét.

### Đánh giá đạt chuẩn trên một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các gói phụ thuộc trong từng bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm được dự án ghim. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ đến toàn bộ `node_modules` của bản checkout khác cũng tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ khớp lockfile thôi không biến nó thành bản cài đặt của bản checkout này. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` để cài đặt khi kho lưu trữ đã chứa đầy đủ mọi gói bắt buộc. Thiếu một gói là thiếu điều kiện tiên quyết. Giữ nguyên lockfile, các bước kiểm tra toàn vẹn tệp nén và các build script được cho phép. Việc chạy trực tiếp một tệp thực thi kiểm thử nền có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm vào thông thường của trình quản lý gói đã vượt qua. Các phụ thuộc native phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự định và sử dụng trình build hiện có. Trình này tạo các bản clone mới, cài đặt từ lockfile đã đóng băng và ghi lại các gate cùng artifact đã khai báo. Đối với các tệp nén framework được vendor hóa, hãy cung cấp mã revision nguồn đầy đủ và một kho lưu trữ cục bộ chứa revision đó; trình build sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã hoặc khai báo phụ trợ, đồng thời tắt việc đọc cache của Turbo. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã băm SHA-512 của mọi tệp nén đã commit trước khi tiến hành cài đặt ứng dụng hoặc chạy các gate. Một kho Git cục bộ là nguồn được hỗ trợ và không yêu cầu phải push.

Các bản build gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK cũ trước đây, hãy giữ các công cụ build mà revision đó yêu cầu trên biến `PATH` của trình build cô lập. Nếu các script build của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản build đã khai báo của gói trong cùng image, với cùng `PATH` và chính sách mạng, trước khi đánh giá đạt chuẩn toàn bộ bản phát hành. Biên nhận (receipt) của bản build đầy đủ sẽ định danh các artifact kết quả.

Một thư mục controller cô lập giúp giữ các đăng ký đánh giá đạt chuẩn và đầu ra tách biệt khỏi registry của một controller đang chạy. Tạo một thư mục mới cho lần thử đó, giữ daemon của nó ở trạng thái dừng và dùng cùng một thư mục cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có (phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng cả hai. Trường tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ tên các gate đã khai báo trong `omnitron.release.gates` sang thời hạn tính theo số phút nguyên (`1..1440`, mặc định `120` phút, được ghi nhận trong mỗi `GateOutcome.timeoutMs`). Trình build xác minh tên gate trong `package.json`, thời hạn chờ, các đầu vào Git của `omnitronEsbuildRecovery` và nội dung script — cũng như sự tồn tại và kiểu tệp của `scripts/gates.mjs` — đối chiếu với commit Git đã ghim sau khi cài đặt và trước **mỗi** gate script để các lifecycle hook không thể làm thay đổi chính sách gate sau khi checkout. Nếu không có cả hai, manifest sẽ ghi nhận là `not-run`; việc có một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã vượt qua. `OMNITRON_HOME` cô lập trạng thái của controller, chứ không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đã đóng băng. Cơ chế tái sử dụng bản build băm các quy tắc override hiệu lực của pnpm, thứ tự của chúng và nội dung các tệp nén override cục bộ. Do đó, các tệp gắn định danh phiên bản, alias, bộ chọn theo gói cha và các mục gỡ bỏ phụ thuộc đều tham gia vào cùng một danh tính bản build mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của tệp nén tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các tệp nén override cục bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Một gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng override được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm nhắm vào gói con trực tiếp, trong khi override lồng nhau của npm còn tác động đến các gói hậu duệ sâu hơn. Omnitron từ chối thực hiện một phép chuyển đổi không được hỗ trợ thay vì nới rộng phạm vi ảnh hưởng của nó. Các tệp nén cục bộ gắn định danh phiên bản cũng yêu cầu đường dẫn phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt và đã xác minh cho mục tiêu được chọn. Nó không nới lỏng các bước kiểm tra nguồn, lockfile, tệp nén hay kiểm tra tiếp nhận runtime. Xem chi tiết [ngữ nghĩa override của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa override gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành dữ liệu nguồn gốc build công khai trong CLI, Console và các manifest được xuất ra. Hãy dùng Git credential helper hoặc SSH agent để xác thực. Các bản build phát hành từ chối các URL remote có chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi clone hay ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest không an toàn hoặc sai định dạng hiện có sẽ được báo cáo là **manifest không hợp lệ**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản build chưa hoàn tất. Danh mục giữ lại không công bố siêu dữ liệu thô của nó, bao gồm cả các manifest của trình tạo được nhúng bên trong. Quá trình kiểm tra tiếp nhận kiểm tra chính các danh tính đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục một manifest gốc đã xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi tác vụ build cho controller từ CLI hoặc mục **Phát hành → Tạo bản build** trong Console. Cả hai đều gửi yêu cầu tới cùng một dịch vụ Netron. ID công việc trả về định danh tác vụ đó xuyên suốt các client. Việc đóng client vẫn giữ công việc dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, slot build và hỗ trợ xuất bản. Hộp thoại build trên Console đọc cùng các năng lực đó và tôn trọng các controller cũ hơn chỉ có một trình build độc quyền. Các dự án khác nhau có thể build đồng thời. Yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID công việc hiện có. Dùng ID đó để theo dõi hoặc hủy công việc. Theo mặc định, controller khởi chạy tối đa hai bản build, hoặc một bản trên trình build một CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance sao cho phù hợp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Việc hủy một công việc đang trong hàng đợi sẽ gỡ bỏ nó trước khi cài đặt hoặc thực thi. Mỗi công việc đang chạy có thư mục nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các công việc đang xếp hàng và đang chạy xuất hiện trong chế độ xem **Phát hành** của dự án. Workspace toàn cục hiển thị các công việc đang hoạt động trên khắp các dự án. Người vận hành có thể hủy một công việc. Người xem có thể kiểm tra tiến độ của nó. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử công việc lưu lại tên các biến môi trường nhưng lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Một công việc chưa hoàn tất được đánh dấu là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại công việc đó.

#### Triển khai bản phát hành đã đạt chuẩn {#deploy-a-qualified-release}

Hãy build trên máy khớp với môi trường thực thi mục tiêu, bao gồm tệp thực thi Node, ABI và libc. Điểm vào `release build` chạy ở tiền cảnh hỗ trợ các trình build CI cô lập không có controller đang hoạt động. Một kho lưu trữ phát hành tương thích S3 dùng chung đã cấu hình sẽ chuyển tiếp các bản phát hành đạt chuẩn giữa trình build và controller. Chỉ mục được xuất bản sau khi toàn bộ các byte đã đến nơi. Các trình ghi hiện tại đánh địa chỉ từng payload bằng SHA-256 và commit chỉ mục định dạng 2 bằng lệnh S3 PUT có điều kiện. Các trình xuất bản đồng thời có các bản build khác nhau dưới cùng một ID không thể ghi đè payload thắng cuộc. Các kết quả đo lường đồng thời của cùng một bản build sẽ hợp nhất vào chỉ mục hiện tại. Các trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản hoặc kéo dữ liệu từ kho lưu trữ dùng chung trước khi bật ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ nguyên định dạng 1. Việc cập nhật nội dung của nó hoặc thực hiện sửa chữa sẽ xuất bản một snapshot định dạng 2 đã xác minh. Các ứng dụng đã được cài đặt sẵn vẫn sử dụng lựa chọn cục bộ của chúng. Đầu cuối S3 phải hỗ trợ PUT có điều kiện và strong ETag.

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

Mục **Phát hành → Tạo bản phát hành** cung cấp tùy chọn **Xuất bản bản build đã xác minh lên kho lưu trữ dùng chung** khi controller quảng bá một đích đến đã cấu hình. Cả hai client đều gửi cùng một công việc. Quá trình xuất bản bắt đầu sau khi mọi gate vượt qua và các artifact được yêu cầu đã build xong. Biên nhận cuối cùng bao gồm SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra công việc và dùng `release push <id>` để đối soát bản build đã hoàn tất. Một trình build cô lập vẫn có thể chạy bản build ở tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã cấu hình.

Mục **Phát hành → Triển khai** và hộp thoại phát hành của stack chấp nhận một lựa chọn từ danh mục hoặc một ID phát hành chính xác. Bước kiểm tra ban đầu chỉ đọc. Thao tác **Tải về và xác minh** truyền một bản phát hành còn thiếu vào danh mục của controller và lặp lại bước kiểm tra tiếp nhận của mục tiêu. Quá trình chuẩn bị cũng dàn sẵn các tệp nén đã cài đặt cho một stack cục bộ. Các người vận hành trên các stack khác nhau yêu cầu cùng một bản phát hành còn thiếu sẽ dùng chung lượt tải về. Một thư mục cục bộ chưa hoàn tất vẫn được giữ nguyên vẹn để phục vụ điều tra. Lệnh tường minh `stack start --release` có thể tự tải trực tiếp từ kho lưu trữ đã cấu hình. Quá trình tự động tiếp tục sử dụng lựa chọn đã cài đặt.

Trong khi khởi động, CLI tương tác và Console hiển thị các quan sát đang thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Việc truyền tải hoàn tất hoặc nguồn cấp tiến độ không khả dụng không làm kết thúc quá trình khởi động. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Việc rollback sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi động. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu bền vững.

Các slot build và lease triển khai bảo vệ những tài nguyên khác nhau. Trên các node rời rạc, các dự án triển khai độc lập với nhau. Các đợt triển khai bất biến chờ tối đa năm phút cho một trình ghi đã xác định trên một node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị bằng 0 sẽ báo cáo tranh chấp ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm giữ và stack đang giữ lease đó. Các node khác đã giành được lease sẽ được giải phóng trong khi chờ đợi. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước phép biến đổi đầu tiên sau khi hết tranh chấp. Một lệnh từ xa chưa được giải quyết đòi hỏi phải kiểm tra. Tất cả các node mục tiêu phải có thể truy cập được để giành lấy lease cho một đợt triển khai bất biến.

Tài liệu thiết kế mặt phẳng điều khiển mô tả ranh giới sở hữu và các kịch bản lỗi cho máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi nhận gói Git sở hữu nó trong `artifacts[].packageSource`. Bản đồ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục được khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256, cùng với đường dẫn đã biên dịch và SHA-256 từ closure đóng gói thực tế. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và các ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Khi không chọn stack, nó kết hợp các stack đã cấu hình và từ chối các binding xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà không thực thi mã ứng dụng hoặc mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong cơ sở dữ liệu, cũng không kiểm kê mọi tệp mã nguồn được import. Một registry có thể thay đổi khi thêm migration; dấu vân tay của nó tách biệt với bản đồ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh nội dung migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được import giữ nguyên bản ghi của bên tạo. Các bản ghi bị thiếu trong một artifact cũ hơn mang nghĩa **không xác định**, và một bản đồ tệp migration trống không chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra gói lưu trữ mà không cần chạy {#inspect-an-archive-without-running-it}

Sử dụng điểm đầu vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra ngoại tuyến các module đã biên dịch, tệp nhị phân gốc hoặc tài nguyên tĩnh:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được rà soát, độc lập với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact bên tiêu thụ, bên tạo và mục tiêu ban đầu của nó, closure đã được xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu. Kho mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng việc tải bản phát hành, giải nén có giới hạn và xác minh toàn bộ closure. Nó chấp nhận một mục tiêu khác với máy thực hiện kiểm tra và không bao giờ import mã ứng dụng, khởi động owner hay ghi nhận một lượt cài đặt. Các tệp được yêu cầu phải là thành phần vật lý thông thường. Việc băm được thực hiện theo luồng; `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm đầu vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa dù thành công hay thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối chiếu với manifest tin cậy, chứ không chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay tính an toàn của migration. Một gói lưu trữ cũ không có thông tin khởi chạy đã biên dịch, closure hoặc mục tiêu được ghi nhận sẽ bị từ chối. Trình tải dùng chung xác minh tất cả các gói lưu trữ trong bản phát hành được chọn, vì vậy một artifact đồng cấp bị thiếu hoặc bị hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một gói lưu trữ ứng dụng đã kiểm tra chứa mã đã biên dịch, các phụ thuộc production, các gói tùy chọn đã cài đặt và các peer dependency đã phân giải. Hãy dựng nó với hệ điều hành, kiến trúc, tệp nhị phân Node và libc mục tiêu. `omnitron release show <release>` và **Releases → Built with** hiển thị mục tiêu này. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng bao gồm mã băm của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp bootstrap của riêng mình. Quá trình cài đặt cục bộ và từ xa bảo toàn cùng một đồ thị phụ thuộc đã lưu trữ: các byte của gói, các peer, các phụ thuộc tùy chọn và danh tính module vẫn giữ nguyên như những gì đã được bản dựng chấp nhận. Một owner được cập nhật độc lập cung cấp khả năng giám sát tiến trình và chính xác tệp thực thi Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của owner là các danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng cơ chế giải nén gói lưu trữ có giới hạn và xác minh closure. Trước khi thực thi, chúng xác minh mã băm và kích thước gói lưu trữ, điểm khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload, mục tiêu và các tùy chọn Node được phép. Quá trình phân phối đã kiểm tra chạy ngoại tuyến, không cài đặt phụ thuộc hay liên kết lại đồ thị. Sự không khớp sẽ từ chối thao tác kèm theo nguyên nhân; hãy dựng lại cho mục tiêu yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một gói lưu trữ đã cài đặt.

Quá trình xét duyệt từ xa và phân phối đã kiểm tra sử dụng cùng một đầu dò owner gốc đã xác thực. Nó xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime được niêm phong và giao thức thực thi thường trú Netron riêng tư phiên bản 1. Đầu dò đo lường mục tiêu bằng tệp thực thi Node thực tế của owner, độc lập với bộ điều khiển và shell đăng nhập SSH. Quá trình xét duyệt so sánh nền tảng, kiến trúc, phiên bản Node, ABI gốc, SHA-256 của tệp thực thi và libc với bên tạo của từng artifact. Một commit framework khớp nhau không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó; owner cung cấp binding thực thi. ID owner, PID và epoch của bộ điều khiển được kiểm tra trước khi phân phối, đăng ký và khởi động. Một giao thức không xác định, daemon bị ghép cặp hoặc quyền cấp đã thay đổi sẽ từ chối thao tác. Các kiểm tra này bảo toàn các yêu cầu hiện có về vai trò và rào chắn bên nhận; chúng không phải là một giao dịch xuyên suốt các nút. Một owner cũ hơn có thể chạy SDK tương thích riêng của ứng dụng mà không cần tuyên bố các khả năng biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá trị được ghi nhận trong gói lưu trữ. Các đường dẫn module bổ sung, loader và preload không thể được chứng thực. Sau khi khởi động, owner xác minh điểm đầu vào ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy cho phép CLI và Console phân biệt lịch sử phân phối với bản phát hành mà một tiến trình thực sự đang chạy.

### Diễn giải quá trình khởi động từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Nút tiếp nhận đã khởi động ứng dụng chưa? Bộ điều khiển có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe ứng dụng trước khi thực hiện lại việc khởi động.

Bộ điều khiển có thể đọc chẩn đoán theo phạm vi của bên nhận sau khi mất phản hồi SSH. Nó phân biệt kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi động một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô được giữ lại trên nút tiếp nhận.

Quá trình cấp phát có thể chờ tối đa hai phút khi các kiểm tra chưa hoàn tất duy nhất là những đầu dò sức khỏe Docker đầu tiên. Nó kiểm tra cùng danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng của nó tách biệt khỏi bản checkout của nhà phát triển. Bản phát hành được chọn của nó xác định gói lưu trữ và manifest được sử dụng cho các lần khởi động sau này. Cấu hình của dự án đã đăng ký vẫn cung cấp thư mục làm việc, môi trường, vị trí dữ liệu và hạ tầng. Một stack chưa từng chọn bản phát hành nào vẫn tiếp tục khởi động từ cây làm việc của nó.

Quá trình xét duyệt so sánh các đầu vào mã nguồn của cấu hình với commit phát hành. Các lệnh import tương đối có thể trỏ tới các cấu hình đồng cấp hoặc các tệp dùng chung ở bất kỳ đâu trong cùng kho lưu trữ; các tệp đó và các thư mục cấu hình đi kèm đều tham gia vào quá trình kiểm tra. Một liên kết tượng trưng được sử dụng và đích đã phân giải của nó đều cùng tham gia: chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte hiện tại giống hệt nhau. Mọi liên kết được sử dụng đều phải được theo dõi, bao gồm cả các liên kết trong đường dẫn thư mục; đích đã phân giải của nó phải nằm bên trong cùng kho lưu trữ và không thể là một đầu vào mã nguồn bị bỏ qua. Các quy tắc tương tự áp dụng cho các liên kết được sử dụng bởi các tệp cấu hình đi kèm. Các liên kết chưa được theo dõi hoặc thoát ra ngoài kho, các đích bị bỏ qua, mã được import từ bên ngoài kho lưu trữ và mã nguồn bên trong một Git submodule không có binding được xác minh riêng sẽ bị từ chối xét duyệt.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập hợp các tệp được kiểm tra. Các tệp runtime thông thường bị bỏ qua, chẳng hạn như các bí mật cục bộ trên máy được cấu hình đọc tường minh, vẫn là các đầu vào runtime có các byte không được xác minh đối chiếu với commit phát hành. Ngoại lệ này không làm cho mã được import bị bỏ qua hoặc đích bị bỏ qua của một symlink được sử dụng trở nên hợp lệ để xét duyệt. Một biên nhận mã nguồn không chứng thực mọi tệp bên ngoài hoặc dịch vụ mà mã cấu hình tin cậy có thể đọc.

1. Dựng bản phát hành dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng cần một điểm đầu vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng bootstrap phải tự phân giải bộ điều hợp Titan và Omnitron tương thích của riêng chúng. Theo mặc định, bootstrap được đóng gói là `dist/bootstrap.js`. Thiết lập `releaseEntry` của ứng dụng để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`. Quá trình chuẩn bị xác minh các gói lưu trữ và dàn dựng chúng vào một thư mục riêng tư. Thao tác này có thể chạy trong khi stack đang phục vụ lưu lượng. Một quá trình chuẩn bị thành công có thể báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn dùng mã trước đó. Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"` có nghĩa là bộ điều khiển cần các khai báo từ ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn. Quản trị viên chạy `omnitron topology refresh <project> <stack> --release <release>` trong khi bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng ứng dụng. Kiểm tra lại quá trình xét duyệt và chạy `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` để rà soát các tài nguyên thực tế trước khi lên lịch dừng. Một vị trí đặt yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>` và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các container khác của stack tiếp tục chạy, hãy rà soát `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các ứng dụng, tắt tính năng tự động tiếp tục và bảo toàn quyền sở hữu hạ tầng cũng như bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ `--keep-infrastructure` khi kế hoạch đã rà soát bao gồm việc gỡ bỏ container. Giữ sẵn bản phát hành trước đó hoặc cây làm việc để phục hồi.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh mức độ sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một lần khởi động thông thường tiếp theo, bao gồm cả quá trình khôi phục bộ điều khiển, sẽ chọn cùng một manifest. Các lượt tải lại dự án sẽ bảo toàn mục phát hành vật lý.

Bộ điều khiển lưu ID đã chọn và SHA-256 của manifest trong SQLite. Owner giữ các ứng dụng ở trạng thái bị cô lập trong khi định nghĩa của chúng thay đổi. Nếu owner mất một xác nhận trong quá trình chuyển đổi, hãy kiểm tra stack trước khi ban hành lệnh khởi động tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn việc khởi chạy.

Trước khi kiểm thử khả năng khôi phục sau sự cố của bộ điều khiển, hãy kiểm tra xem `execution.recovery.status` có đang là `ready` cho thế hệ mới hay không. Việc dừng hoặc khởi động một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố xảy ra trước khi có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của mình và supervisor phải chờ đối soát. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để khôi phục phiên bản trước, hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng lệnh khởi động đó với ID bản phát hành trước đó. Nếu mã nguồn ban đầu là cây làm việc, hãy sử dụng `omnitron stack start <project> <stack> --working-tree`. Lựa chọn này ảnh hưởng đến các lần khởi động lại sau này. Các migration cơ sở dữ liệu, các lượt ghi bên ngoài và các sự kiện đến trong thời gian ngừng hoạt động cần có kế hoạch tương thích và khôi phục riêng. Việc khôi phục mã nguồn không khôi phục dữ liệu đó.

Việc ghim cục bộ yêu cầu một owner thực thi độc lập đang kết nối trên macOS hoặc Linux và mã băm của tệp thực thi Node được ghi nhận tại thời điểm dựng. Một phân bổ do bộ điều khiển khác sở hữu sẽ lấy bản phát hành từ bộ điều khiển đó. Một gateway cục bộ đang phục vụ thư mục tĩnh thuộc cây làm việc có thể thay đổi sẽ không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng dựa vào script hoặc symlink bên ngoài gói lưu trữ phải đóng gói phụ thuộc đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy áp dụng cùng quy trình chuẩn bị bản phát hành, dừng có rà soát và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển không ghim phiên bản cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố khả năng `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận bản phát hành trên Console sẽ hiển thị những bản đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ lại cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm đầy đủ các gói lưu trữ producer cho mọi ứng dụng được nhập vào. Chỉ riêng mã băm script của một shared worker không đủ để ghim SDK mà nó import.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và những container khác của nó cần được giữ nguyên.
3. Khởi động bản phát hành mới một cách tường minh. Owner sẽ xác minh chính xác các generation đã dừng, hủy các source watch lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các bản đăng ký nằm ngoài đồ thị đích. Sau đó, nó tiếp nhận quá trình khởi động bình thường theo thứ tự phụ thuộc. Nhật ký, artifact và hạ tầng được bảo toàn.
4. Xác minh bản phát hành quan sát được và trạng thái sức khỏe của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh thao tác khởi động đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn trong SQLite. Quá trình boot và khôi phục tự động không bao giờ tự ý xóa các ứng dụng đang được giữ lại.

Để rollback, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn lại một cách tường minh bản phát hành trước đó của nó. Các bản đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ các artifact đã niêm phong ban đầu đó. Một kế hoạch đã lỗi thời, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; nó không được coi là một lần gỡ bỏ thành công.

Đối với các lần mở rộng một ứng dụng có thể hoàn tác trên bên nhận có công bố `stoppedStackReconciliation`, `omnitron stack check-release` và `omnitron stack start` chấp nhận `--infrastructure preserve --add-application <name>` (dành cho một ứng dụng độc lập không có phụ thuộc khởi động hoặc migration) và `--return-expansion <digest>` (kèm theo `--deployment-review`) để quay lại một cách sạch sẽ.

Một stack phát triển riêng biệt khi đó có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có rà soát đối với toàn bộ ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và cũng không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc đã đăng ký hoặc từ một bản phát hành được chọn. Việc chạy trên máy chủ cục bộ, dùng một bản checkout của dự án làm `cwd`, và đặt `watch: true` không đồng nghĩa với việc mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm đầu vào của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. Lệnh `stack start --working-tree` sẽ thay đổi các lần khởi chạy sau cho tất cả ứng dụng của stack đó và yêu cầu một lần dừng có rà soát đối với stack đó. Lệnh `project reread` giữ nguyên bản phát hành đã chọn. Hiện tại chưa có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã nguồn trên cây làm việc và mã bản phát hành. Đừng tự ý thay thế payload đã cài đặt hay định nghĩa lại mục nhập owner để giả lập việc này: làm vậy sẽ bỏ qua cơ chế lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững trong các bước khởi động, đọc lại và chẩn đoán, cùng với quá trình chuyển đổi owner giới hạn trong các ứng dụng được chọn. Nó phải bảo toàn danh tính của các tiến trình khác, chịu được sự gián đoạn của controller và giữ lại nguồn trước đó để rollback. Cho đến khi hợp đồng đó được triển khai và kiểm định đạt chuẩn, một stack chứa các dịch vụ khoa học dùng chung hoặc dịch vụ sản xuất tuyệt đối không được chuyển sang chế độ phát triển như một cách sửa lỗi cho frontend.

### Sử dụng một ứng dụng từ dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được build độc lập. Bản phát hành producer đó phải đã tồn tại sẵn trong kho lưu trữ bản phát hành của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console cũng hiển thị cùng mã băm này trong mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này sẽ kiểm tra các cổng kiểm định (gate) của producer, kích thước và mã băm của gói lưu trữ, điểm đầu vào đóng băng, nguồn gói và đích thực thi. Một gói lưu trữ cũ không có các bản ghi đó sẽ không thể được nhập vào. Bí danh (alias) của consumer chỉ đổi tên ứng dụng trong stack của nó; nó không build lại gói lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer cùng gói lưu trữ của nó, vì vậy nó vẫn tự chứa đầy đủ ngay cả khi bản phát hành producer độc lập bị xóa khỏi kho sau này. Các lần nhập lồng nhau bảo toàn mọi tham chiếu producer và các kết quả gate độc lập của từng producer.

Trong mục **Releases → Artifacts**, hãy mở rộng phần nguồn của một ứng dụng để xem kho lưu trữ và commit của producer, commit của SDK, đích thực thi và chuỗi manifest. Đầu ra dạng văn bản và JSON của CLI cũng hiển thị cùng thông tin nguồn gốc theo từng ứng dụng này. Các trường nguồn ở cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các đầu vào bản build đã được ghi nhận; các quan sát về lần khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng cài đặt bản phát hành **cục bộ** đã xác minh. Hãy chuẩn bị và chọn bản phát hành consumer như mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với owner thực thi cục bộ, đồng thời adapter và các gói phụ thuộc riêng của nó phải nằm bên trong gói lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Giá trị `cwd` tường minh có thể trỏ đến dữ liệu có thể thay đổi ở bên ngoài, nhưng không được đưa lại mã nguồn runtime hoặc các gói phụ thuộc từ một bản checkout phát triển. Một mục nhập `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật watcher.

Quá trình chuẩn bị xác minh mã nguồn mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và topology vẫn chưa được biết cho đến khi khai báo của nó khả dụng thông qua vòng đời ứng dụng thông thường; một bản nhập chưa thể phân giải sẽ được báo cáo tường minh. Khi thay thế một bản phát hành được chọn, các bước kiểm tra migration sẽ so sánh gói producer thực tế với các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được nhập sẽ bị từ chối trước khi thực hiện cấp phát hoặc thay đổi đăng ký. Thao tác đó đòi hỏi các khai báo triển khai do producer thu thập và một owner từ xa tương thích; một bản nhập cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh nhưng không báo cáo biên nhận khởi chạy. Bản phát hành được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào trong số đó được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn một artifact bản phát hành vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong một artifact ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không cần khởi động tiến trình web nào. Trình build bản phát hành sẽ đưa artifact được tham chiếu vào, kiểm tra khai báo mount và ghi lại mọi chương trình migration được khai báo. Việc build bản phát hành consumer đầu tiên không yêu cầu phải có stack đang chạy hoặc bản cài đặt consumer nào tồn tại trước đó.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron xác minh payload đã cài đặt và gắn thư mục của nó ở chế độ chỉ đọc tại `target`. Công cụ chẩn đoán stack trên CLI và Console sẽ chỉ rõ tên ứng dụng, dịch vụ và `target` vẫn đang chờ được chọn. Topology có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm đầu vào công khai `@omnitron-dev/omnitron/runtime` để gắn đầu ra bền vững của nó với các byte đã được tiếp nhận cho lần khởi chạy đó. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider được khởi tạo. Điều này không tạo thêm sự phụ thuộc nào vào Omnitron cho bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm đầu vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt nội bộ. | Ghi nhận danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt kế thừa không có hợp đồng nguồn gốc tương thích. | Báo cáo không rõ nguồn gốc hoặc từ chối thao tác đòi hỏi thông tin này. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Các lỗi này không bao giờ chuyển thành trạng thái context không khả dụng (`unavailable`). Các tiến trình con của bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã được kiểm tra đó. Môi trường phát triển trên cây làm việc vẫn giữ đường dẫn nạp thông thường của nó.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập vẫn giữ nguyên bản phát hành, manifest, gói lưu trữ, commit dự án và commit SDK của producer gốc. Consumer ghi lại bản phát hành được chọn và bí danh ứng dụng một cách riêng biệt. Quá trình chuẩn bị cục bộ và việc tạo biên nhận từ xa đều sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh một liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành đã chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer sẽ không bị nhầm lẫn là các lần triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy kế thừa vẫn giữ nguyên ý nghĩa ban đầu của chúng.
Các bản nhập từ xa vẫn chịu các giới hạn triển khai được mô tả ở trên.

`ownerAttestation` mang giá trị `null` một cách tường minh: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy từ process-owner hay quá trình xác minh liên tục đối với bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn chưa được báo cáo. SDK ứng dụng không thể bổ sung các khả năng mà owner không hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu xử lý công việc. Thao tác này xác minh chính điểm đầu vào thực tế của script; biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế cho bước này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hoặc tiến trình. Việc phân tích cú pháp chỉ kiểm tra tính hợp lệ của sáu trường danh tính; nó không tiếp nhận artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một bộ thu thập dữ liệu (data collector), hãy commit một phiên thu nhận (ingestion session) kèm ngữ cảnh này trước khi mở luồng bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước hạ nguồn. Đừng gắn nhãn lại các dòng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime của bộ tổng hợp hiện tại. Hãy giữ nguyên trạng thái thiếu bằng chứng lịch sử một cách tường minh.

### Đóng gói một bản phát hành đặc thù theo dự án {#package-a-project-specific-release}

Sử dụng điểm đầu vào headless `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest đã ký riêng hoặc các artifact native. Đưa các tệp đã được phê duyệt vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sẽ từ chối các liên kết tượng trưng (symlink). Trình ghi gói lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ bản phát hành hiện có khi hai trình build hoàn thành cùng một lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án. Commit dự án được chọn sẽ quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer.
  Controller sẽ phân giải cấu hình registry của dự án, kiểm tra các tệp archive gốc
  với giá trị băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng
  và kiểm tra các tệp package đã cài đặt. Không cần một bản checkout Omnitron nằm
  cùng cấp. Các tệp archive phải chứa đầy đủ `gitHead`; các package cũ hơn không có
  bằng chứng đó sẽ không thể xác định commit framework của mình. Thông tin xác thực
  registry thuộc về cấu hình trình quản lý package, không nằm trong release manifest.
- **Archive framework đã commit.** Một workspace có thể ghim các tệp tarball framework
  cục bộ trong Git. Cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`.
  Trình build release sẽ độc lập build commit đó từ nguồn đã chọn, so sánh nội dung
  package với các tệp archive, kiểm tra giá trị băm SHA-512 trong lockfile và xác minh
  các tệp package đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ hay tên nhánh
  cụ thể. Một manifest do dự án tiêu thụ tự viết không thể tự nó chứng minh nguồn gốc
  package.
- **Checkout được liên kết.** Đối với việc phát triển framework, hãy trỏ các liên kết
  workspace tới một bản checkout Omnitron duy nhất. Controller sẽ build các package được
  liên kết từ bản clone sạch của nó. Việc trộn lẫn các package framework dạng liên kết
  và từ registry sẽ làm quá trình build thất bại.

### Đọc kết quả build {#read-the-build-result}

Một manifest được lưu giữ có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có
nghĩa là bản release đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một
kết quả gate và artifact đã được ghi nhận. `release build` chỉ thoát với mã **0** khi
mọi kiểm tra đã ghi nhận đều đạt và không có artifact nào thất bại, mã **1** khi có
kiểm tra hoặc artifact thất bại, và mã **2** khi các kiểm tra bị thiếu hoặc chưa hoàn tất
(bao gồm `--skip-gates`, quá thời gian chờ và các kiểm tra bị ngắt). Trạng thái thất bại
được ưu tiên hơn các kiểm tra chưa hoàn tất. Tín hiệu hệ thống và các ngoại lệ build xảy
ra trước đó vẫn giữ nguyên mã thoát khác 0 thông thường của chúng.

Console đánh dấu một bản build không thành công là thất bại, hiển thị lý do cụ thể của
gate hoặc artifact, đồng thời lưu giữ release ID, manifest, nhật ký và từng kết quả riêng
lẻ để chẩn đoán. Việc các kiểm tra build thành công không đồng nghĩa với việc được phép
triển khai: các bước xét duyệt về đích triển khai, nguồn, runtime, vai trò và vòng đời vẫn
sẽ chạy khi chọn bản release.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí repository và độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì
API của nhà cung cấp lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng,
bản sao (mirror) và repository cục bộ đều dùng chung một quy chuẩn. Repository của package
chính thức là giá trị mặc định được cung cấp bởi metadata của nó, không phải yêu cầu bắt
buộc của nền tảng.

Lưu các cấu hình mặc định của dự án bên cạnh các release gate hiện có trong `package.json`
của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: dạng đầy đủ `refs/heads/...`
yêu cầu chính xác commit phải thuộc nhánh đó; dạng đầy đủ `refs/tags/...` yêu cầu commit
phải khớp với tag đó. Việc bỏ qua trường này không ngầm hiểu là `main`. Cấu hình được đọc
từ commit dự án đã chọn. Thứ tự lựa chọn tuân theo một trình tự duy nhất: giá trị ghi đè
khi build, `omnitron.framework` đã commit, sau đó đến metadata repository của package
framework đã khóa. Các package cũ không có metadata repository sẽ dùng repository được
khai báo bởi package builder. Quá trình phát triển dạng liên kết sẽ dùng bản checkout được
liên kết trừ khi một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ sẽ báo
lỗi ngay thay vì âm thầm chuyển sang chọn nguồn khác.

Một tùy chọn ghi đè có chủ đích cho từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một repository SDK khác hoặc cung cấp bất kỳ giá
trị ghi đè môi trường không rỗng nào đều yêu cầu một phiên quản trị viên hiện hành và một
mục đích kiểm toán bền vững trước khi quá trình build bắt đầu. Các script mã nguồn và
thiết lập môi trường cho Git, trình quản lý package hoặc trình thông dịch có thể thực thi
mã dưới quyền người dùng hệ điều hành của controller. Bản ghi kiểm toán lưu tên các biến
môi trường, tuyệt đối không lưu giá trị của chúng. Một đối tượng môi trường rỗng không
được coi là một bản ghi đè. Người vận hành vẫn có thể build các dự án đã đăng ký bằng cấu
hình nguồn đã commit và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy
cập hiện tại của người dùng hệ điều hành gọi lệnh; việc kiểm tra tính hợp lệ của môi trường
vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trên trình duyệt có thể xác thực cùng một yêu cầu đó bằng hàm
thuần túy `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả
về contract `FrameworkSource` và từ chối các trường không xác định, ref mơ hồ cũng như
thông tin xác thực; nó không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các
bản build thông thường không cần thêm trường nào. CLI và Console báo cáo repository đã chọn,
ref và commit chính xác trong tiến trình build. Các giá trị ghi đè được lưu cùng với yêu
cầu build, và manifest kết quả sẽ giữ lại repository đã phân giải, commit chính xác cùng
mọi ref bắt buộc. Console vô hiệu hóa tính năng ghi đè khi không có quyền quản trị viên hiện
hành hoặc khi một controller cũ hơn không báo cáo hỗ trợ; các controller đó vẫn giữ nguyên
hành vi chọn nguồn trước đây. Thông tin xác thực phải được giữ trong SSH agent hoặc
credential helper của Git; các URL chứa mật khẩu hoặc HTTP token sẽ bị từ chối trước khi
ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng chính cấu hình, cơ chế xác thực và HTTP client của
pnpm. Workspace sạch được chọn sẽ cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình
người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người
dùng. Các registry theo scope, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như
lệnh cài đặt đóng băng (frozen install). Quá trình xác minh tải xuống không bao giờ thực
thi các hook vòng đời package hay `.pnpmfile`. Dữ liệu byte nén gốc phải khớp với mã
SHA-512 đã commit trước khi nội dung của chúng có thể xác định danh tính package.

Hãy chạy controller trong một môi trường thông thường không có các biến chuyển hướng
repository/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh
nguồn từ chối các giá trị ghi đè này vì chúng có thể làm thay đổi repository đang được kiểm
tra. Bộ thực thi release kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội
bộ đòi hỏi phải xóa bớt khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường bị
cắt giảm một phần không được coi là môi trường tiến trình cô lập. Các credential helper
của Git và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký sẽ cung cấp commit đã chọn; không cần dịch vụ
lưu trữ dự án phải truy cập được để clone các đầu vào cục bộ đó. Hãy chỉ định tường minh
một repository SDK cục bộ khi commit của nó chỉ có trên máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản clone sạch, thực hiện cài đặt đóng băng và chạy các gate đã
khai báo, đồng thời xác minh nội dung archive. Bắt buộc phải có sẵn các dependency đã chuẩn
bị hoặc một registry có thể truy cập được; việc chọn Git cục bộ không tự làm cho các
package bị thiếu trở nên khả dụng. Để thực hiện build hoàn toàn ngoại tuyến, hãy chuẩn bị
trước các dependency đó và mọi fixture phục vụ gate.

Trạng thái công bố mã nguồn (source publication) là một quan sát tách biệt tại thời điểm
build. Một repository cục bộ có thể là đầu vào build hợp lệ mà không cần phải được công bố
lên remote. Lỗi mạng hoặc không truy cập được lịch sử kế thừa sẽ mang trạng thái
**unverified** (chưa xác minh), chứ không phải bằng chứng cho thấy commit chưa được công
bố. Chỉ riêng các nhánh theo dõi từ xa (remote-tracking branches) được lưu đệm không đủ để
chứng minh việc công bố. Chính sách `release.requireOnRemote` của stack quyết định liệu
việc xác nhận công bố trên remote có bắt buộc cho việc triển khai hay không. Khi bị bỏ qua
hoặc đặt là `false`, việc công bố không phải điều kiện tiên quyết; tuy nhiên bản release
vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt,
kể cả đối với các producer được nhập vào. Các giá trị ghi đè nguồn không bỏ qua gate, kiểm
tra checksum hay chính sách đó. Những trạng thái này không bao giờ biểu thị nơi ứng dụng
đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, dependency và các gate
đã khai báo phải sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` cho biết
nguồn framework và số lượng package. Dùng cờ `--json` trên CLI để kiểm tra các phiên bản
npm và giá trị băm toàn vẹn đã ghi nhận. Trên một remote stack, một bản release từ registry
yêu cầu một execution owner đã được xác minh và mục tiêu Node tương thích. SDK ứng dụng
của nó vẫn giữ nguyên đồ thị đóng gói chính xác được xác định bởi producer; nó không nhất
thiết phải dùng chung commit SDK với owner. Chỉ nâng cấp riêng backend có thể để lại một
owner cũ hơn tiếp tục quản lý các ứng dụng.

Quá trình xét duyệt release thu thập bằng chứng native thông qua cùng thông tin xác thực
SSH đã đăng ký, cơ chế xác minh máy chủ và endpoint Netron riêng tư giống như lúc cài đặt.
Nó không suy đoán tính tương thích từ phiên bản daemon công khai hay yêu cầu ứng dụng phải
sử dụng SDK của controller. Đầu dò managed-owner từ xa hiện tại hỗ trợ các bản cài đặt
systemd trên Linux; bản cài đặt cục bộ xác minh resident owner và tệp thực thi native trên
máy chủ cục bộ. Việc thay đổi owner hoặc quyền cấp phép của controller sẽ làm bằng chứng
mất hiệu lực. Một owner không khả dụng, mục tiêu chưa hoàn thiện hoặc daemon bị ghép nối
chặt sẽ dẫn đến từ chối trước khi thực hiện bất kỳ migration hay khởi động lại ứng dụng
nào. Hãy khắc phục điều kiện được nêu và lặp lại bước kiểm tra release; việc thay đổi
build stamp không tạo ra tính tương thích.

Ghim `--project-commit` để tái tạo lại một bản build. Đối với các nguồn dạng liên kết,
`--omni-commit` chọn một bản sửa đổi (revision). Đối với các package từ registry, nó kiểm
tra chính xác commit đã được ghim sẵn bởi các tệp archive của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tài nguyên tĩnh (static bundle) cho môi trường gateway của
stack đó. Quá trình triển khai vẫn giữ lại các thư mục build được mount bởi các gateway
đang chạy và đã dừng, bao gồm cả các gateway cũ mount trực tiếp một bản build. Việc thiếu
liên kết `current-<project>-<stack>` không trỏ sang bản build khác: điểm mount gốc vẫn được
bảo vệ khỏi quá trình dọn dẹp theo chính sách lưu giữ. Các tab trình duyệt đang mở vẫn duy
trì quyền truy cập vào các tài sản được băm theo nội dung của chúng khi một bản build mới
hơn được xuất bản.

`--keep-source` giữ lại các bản clone build sau khi thành công. `--skip-gates` ghi nhận
các gate ở trạng thái chưa chạy; nó không tạo ra một bản release đã xác minh phù hợp cho
một stack yêu cầu các gate đó.

Để chạy các kiểm tra hiện có của workspace dưới dạng release gate, hãy khai báo tên các
script đó trong `package.json` của workspace. Ví dụ, đặt
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
khi cả hai script đều tồn tại. Mỗi script sẽ chạy lần lượt qua `pnpm run` với giới hạn
thời gian cho từng gate (`1..1440` phút nguyên; các gate không được liệt kê mặc định là
`120` phút và mỗi `GateOutcome` sẽ ghi nhận `timeoutMs`). Tên gate không xác định hoặc
thời gian chờ nằm ngoài phạm vi cho phép sẽ làm thất bại cả bước xem trước lẫn build, và
trình build sẽ xác minh lại chính sách gate được ghim trong Git cùng nội dung các script
trước mỗi gate. Một script thất bại hoặc bị ngắt sẽ khiến mọi gate phía sau bị đánh dấu là
`not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace. Một dự án cung cấp đồng thời
danh sách này (hoặc `gateTimeoutMinutes`) và `scripts/gates.mjs` sẽ không vượt qua bước
xác thực.

Hãy đọc kết quả các gate và danh sách artifact trước khi triển khai. Manifest mô tả những
gì đã được build; nhật ký kiểm toán của daemon mô tả bản release nào đã được một stack
tiếp nhận.

## Hiểu rõ những gì đã được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là một bản build được lưu trữ và có thể triển khai lên nhiều stack khác nhau; việc build hoặc tải về không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Những gì nó xác lập |
| --- | --- |
| Release manifest | Commit mã nguồn, các build gate và các artifact được đóng gói |
| Inventory stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi audit `stack.start` mới nhất cho stack đó |
| Attestation | Những gì các probe đã đo lường, trên stack nào và vào thời điểm nào |
| Snapshot công bố Git | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Releases**. **Deployment state** liệt kê các stack của dự án, vị trí triển khai (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong trang chi tiết của release và stack. Các liên kết giữa stack và release kết nối những chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận việc mức tải trung bình 5 phút của máy chủ build vượt quá số nhân CPU khi các bước kiểm tra kết thúc; kết quả của các gate vẫn được tách riêng.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã được cấu hình nhưng chỉ có stack từ xa đang chạy. Một release lịch sử hiển thị bên cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build đó sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh (verified launch receipt): release ID, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời gian xác minh sẽ đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy quan sát được đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và các release lẫn lộn vẫn được hiển thị rõ ràng. Một biên nhận chỉ định danh artifact được chấp nhận tại thời điểm khởi chạy; nó không liên tục kiểm tra mã nguồn đã được nạp vào bộ nhớ. Không bao giờ suy đoán danh tính khởi chạy từ bản ghi audit gần nhất, tên thư mục hoặc dấu hiệu trong bộ nhớ đệm build. Một node không thể kết nối hoặc yêu cầu inventory thất bại sẽ vẫn ở trạng thái không xác định (unknown), chứ không phải đã dừng hay trống. Biên nhận khởi chạy tin tưởng vào node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là các chứng thực từ xa có chữ ký (signed remote attestation) để chống lại một máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận của nó. Trình đọc dùng chung yêu cầu hai giá trị này phải khớp nhau khi owner cung cấp một generation. Điều này bao phủ các thread worker, process pool và các ứng dụng chỉ có worker không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế một tiến trình con sẽ làm mất hiệu lực của biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, cơ chế thay thế tự động sẽ lặp lại quá trình xác minh tệp thực thi gốc và môi trường loader trước khi sinh tiến trình mới. Khi thành phần tiến trình đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận chính xác các tiến trình con của supervisor và pool worker đang hoạt động được quan sát trong suốt quá trình kiểm tra đó. Tệp bị thay đổi, quá trình tiếp nhận thất bại, thiếu worker hoặc việc dừng đồng thời sẽ giữ trạng thái lý do ở mức **unreported** một cách tường minh. Do đó, việc tái chế (recycling) worker thông thường vẫn có thể lấy lại được biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước (resize) hoàn thành một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng (readiness) và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bằng một PID dương. Các owner cũ không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính sẽ vẫn ở trạng thái **unreported** cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi replica vật lý mang generation và biên nhận riêng của nó; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng một mô hình với Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm trường hợp release hiện tại chưa được báo cáo hoặc lịch sử/inventory không khả dụng; `1` có nghĩa là lỗi lệnh. Đầu ra JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Inspect installed files** trên hàng Deployment state của stack, hoặc cờ `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem (viewer); nó không bao giờ chạy trong quá trình thăm dò trạng thái định kỳ và không bao giờ khởi động lại ứng dụng. Node gắn kết lần đọc của mình với các quan sát mới từ owner về tiến trình, thời điểm khởi chạy và entry point, sau đó tính hash cho các tệp lưu trữ (archive) còn giữ lại và bootstrap hiện tại. Controller đối chiếu giá trị SHA-256 **và số byte** của tệp lưu trữ với mọi manifest khớp của dự án.

Kết quả sẽ tách biệt một base release được giữ lại khỏi các chỉnh sửa đã cài đặt. Một bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ bị đánh dấu là **modified**. Các artifact được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên đều vẫn hiển thị ở trạng thái mơ hồ (ambiguous). Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Việc thiếu tệp lưu trữ, backend node không được hỗ trợ, build stamp không khả dụng, lỗi catalog và các thay đổi xảy ra trong quá trình kiểm tra đều được hiển thị tường minh, thay vì trở thành kết quả khớp sai lệch. Đầu ra JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các chỉnh sửa, sự mơ hồ hoặc quá trình kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra có giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, 8 tệp lưu trữ cho mỗi bản cài đặt, 512 MiB cho mỗi tệp lưu trữ và 2 GiB dữ liệu lưu trữ đầu vào trên mỗi node. Các tiến trình con xử lý lưu trữ có thời hạn 10 giây và đầu ra giới hạn; tác vụ đọc đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với 4 yêu cầu đồng thời và báo cáo bất kỳ node nào bị loại trừ do vượt quá ngân sách thời gian. Các bản cài đặt lớn hơn hoặc thiếu mã nguồn đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không chấp nhận bất kỳ đường dẫn tệp, biến môi trường hay nội dung lưu trữ nào từ phía người xem.

Nhãn trung tính **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** có nghĩa là manifest đã ghi nhận kết quả công bố mã nguồn tích cực. **Git: unpublished source** có nghĩa là nó đã ghi nhận kết quả âm tính, bao gồm cả trường hợp mã nguồn được chỉ định rõ là cục bộ. **Git: unverified** có nghĩa là trình build không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng về mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên artifact store hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới sẽ truy vấn các nhánh (branch) và thẻ (tag) hiện tại của origin đã khai báo. Chỉ riêng các remote ref được lưu trong cache không thể xác lập việc công bố. Các manifest cũ hơn vẫn giữ nguyên quan sát theo dõi remote (remote-tracking) yếu hơn do trình build của chúng tạo ra; việc nâng cấp Console không củng cố hay viết lại các biên nhận đó. Hãy build lại để thu thập quan sát mới. Chính sách stack `requireOnRemote` hiện có vẫn tiếp tục đánh giá dựa trên kết quả đã ghi nhận để một bản nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hoặc thao tác rollback.

Các cấu hình được nhập vào vẫn giữ nguyên namespace runtime của chúng. Trạng thái triển khai liên kết namespace đó với cặp project/stack chuẩn tắc (canonical) và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn được giữ ở trạng thái không chắc chắn một cách tường minh; không cần đăng ký thêm dự án.

Entry point an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` export các hàm `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi chạy, dừng hay triển khai bất kỳ thứ gì.

## Danh tính phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các override tương đối dạng `file:` và `link:` được phân giải từ workspace tiêu thụ trong profile phát triển, bao gồm cả các phụ thuộc bắc cầu (transitive dependency). Hãy sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các tệp lưu trữ đã commit.

Gói bundle cục bộ mang theo các gói trong workspace và các override tệp lưu trữ `file:` cục bộ. Nó yêu cầu pnpm cung cấp các override có hiệu lực, xác thực tên gói của từng tệp lưu trữ, đồng thời ghi nhận phiên bản và mã SHA-256 của nó vào `BUNDLE.json`. Máy đích sẽ cài đặt chính xác những byte đó. Một tệp lưu trữ bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản trên registry. Bản sao được xác minh lại trước khi hoàn tất gói bundle; việc thay đổi tệp lưu trữ trong lúc đóng gói sẽ làm bản build thất bại. Nội dung tệp lưu trữ, cấu hình phân giải và các lockfile cũng tham gia vào bộ nhớ đệm build ứng dụng, bao gồm cả các thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn (optional dependency) sử dụng cùng một override như các phụ thuộc tiêu thụ bắc cầu. Các override phiên bản trên registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt tại máy đích; cây thư mục `node_modules` của macOS không bao giờ bị sao chép sang Linux. Sau khi xuất bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, xóa override tệp lưu trữ cục bộ, và xác minh bằng một lượt cài đặt sạch trước khi triển khai.

### Xác minh phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy so sánh từng phiên bản chính xác với mã SHA-512 đã lưu của nhà xuất bản. Một bản tải lên đã được chấp nhận, một distribution tag và một tarball có thể tải xuống có thể xuất hiện vào những thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một bộ nhớ đệm mới để truy vấn cùng một chỉ mục như khi cài đặt. Nếu thao tác đọc này trả về `ETARGET` sau khi npm đã chấp nhận bản tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục của registry được cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh mã SHA-512 của các byte đã tải xuống với cả giá trị integrity trên registry và biên nhận chuẩn bị (Omnitron 0.4.46 ghim Xec `0.13.11` và Kysera `0.10.8`). Khi toàn bộ lô đều khớp, hãy cập nhật đồng thời các manifest và lockfile. Giữ mọi ngoại lệ về độ tuổi phát hành tối thiểu (minimum-release-age) giới hạn trong phạm vi một phiên bản gói chính xác đã được xác minh. Chạy hai bản build từ các bản checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và đích build. So sánh runtime, các tệp lưu trữ ứng dụng và tài nguyên tĩnh, sau đó kiểm thử việc tiếp nhận (admission) các tệp lưu trữ kết quả đối với runtime đích. Các đăng ký release đang hoạt động vẫn tiếp tục tham chiếu đến các mã băm gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace của dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ xa sẽ gán một operation ID cho quá trình cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung một máy chủ và một tên ứng dụng sẽ có các quan sát riêng biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó phía sau một tùy chọn điều khiển tường minh. Sử dụng **Audit** cho các lần khởi chạy đã được ghi nhận và **Releases** để xem bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng phát triển có thể dùng chung một bản checkout Omnitron đồng cấp (sibling checkout). Trình build release tái tạo bố cục tương đối đó bằng các bản clone sạch từ những commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng quy trình xác thực này thông qua entry point chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Trình lập kế hoạch từ chối nhiều thư mục gốc mã nguồn bên ngoài, các đích nằm ngoài workspace và các bố cục thoát ra khỏi thư mục build cô lập. Công cụ cũng phải kiểm tra rằng các liên kết đã cài đặt và manifest của gói có tồn tại. Các phụ thuộc đã xuất bản không cần bố cục checkout đồng cấp. Không được thay thế bước xác thực này bằng một số lượng liên kết cho phép: việc thêm một module framework không làm thay đổi tính chất một bố cục có thể tái tạo được hay không.

Khi xác minh một lockfile tiền nhiệm đã vá trong lần chuyển đổi registry theo scope đầu tiên, `@omnitron-dev/omnitron/source-layout` cũng export hàm `previousPrismLayout(lockfile, selector, digest)` (yêu cầu selector chính xác dạng `'@omnitron-dev/prism@<semver>'` và chuỗi SHA-256 64 ký tự hex khớp với `patchedDependencies` của lockfile cũng như `patch_hash` của mọi snapshot Prism). `readReleaseGraph` và `readFrameworkLayout` tiếp tục từ chối mọi bản vá `@omnitron-dev/*` cục bộ trên các release ứng viên.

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

Bản chứng thực (attestation) ghi lại những gì các probe đã đo đạc về một bản phát hành trên một stack được chỉ định. Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động bình thường.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` đưa các probe riêng của bản phát hành lên node của stack và chạy chúng trong phạm vi deployment lease của nó. Dự án cung cấp phần triển khai probe của mình. Daemon sẽ ghi lại kết quả và nguồn gốc của mã nguồn probe.

Thay vào đó, để gửi một kết quả đã thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra tính mới của bản chứng thực so với lịch sử triển khai. Một lỗi probe đã được ghi nhận vẫn giữ nguyên là lỗi; việc lưu trữ kết quả không biến nó thành một gate đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và giữ thông tin xác thực của nó trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull sẽ kiểm tra bản phát hành nhận được trước khi cung cấp ở cục bộ. `--root <dir>` thay đổi thư mục gốc phát hành cục bộ. `push --repair` ghi lại các đối tượng khi kho lưu trữ bị phát hiện hư hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên build node {#private-s3-on-a-build-node}

Một bucket S3 có thể phục vụ các builder trên những máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO được gán vào loopback, hãy cấu hình builder trên máy chủ lưu trữ với endpoint cục bộ của nó. Trên các builder khác, hãy thêm một tuyến SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các tác vụ build và Console đều sử dụng cùng một cấu hình.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ (local forwarding) tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Giữ trạng thái tắt đối với phiên shell, agent forwarding, PTY và remote forwarding. Khóa riêng tư được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến này, hãy xác minh dấu vân tay (fingerprint) của máy chủ SSH thông qua quy trình đăng ký node hoặc một kênh đáng tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Hãy giới hạn phạm vi của tài khoản ghi (writer) vào các đối tượng của dự án tương ứng và chỉ cấp cho tài khoản đọc (reader) quyền truy cập cần thiết để tải về các bản phát hành đã được xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đã cấu hình. Việc kiểm tra này đọc dữ liệu cấu hình. Hãy xác nhận việc phân phối thực tế bằng cách xuất bản một bản phát hành đã kiểm tra (checked release), pull nó trên một máy chủ khác và so sánh mã băm SHA-256 của chỉ mục (index). Một tuyến SSH đã đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên những máy khác nhau trỏ tới các dịch vụ tách biệt trừ khi tuyến SSH được cấu hình. Hãy nâng cấp tất cả các client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi chỉ mục định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các bên tiêu thụ (consumer). Cấp quyền PUT có điều kiện và GET cho các tài khoản ghi trên đối tượng của dự án đó. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc. Tài khoản đọc phải ghi thất bại, một builder phải thất bại khi ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh đối với một chỉ mục đã biết phải thất bại. Hãy so sánh digest của chỉ mục thực tế và các byte của tệp lưu trữ sau khi pull trên mỗi máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng cho chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và chuyển tiếp ngược (reverse forwarding), agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho mỗi node và đảm bảo tài khoản có thể đọc được các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` đang có hiệu lực và kiểm thử cả một đích được phép lẫn một đích bị từ chối. Lưu giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với thao tác ghi có điều kiện (conditional writes). Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi giả mạo unsigned-trailer trong các điều kiện được ghi nhận trong thông báo của nhà cung cấp. Một bucket bị cô lập và mạng riêng không giúp xác minh chữ ký yêu cầu. [Thông báo bảo mật của MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Lưu giữ các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune sẽ báo cáo những gì nó dự định xóa. Qua RPC (`OmnitronRelease.prune`) và trong Console tại **Releases → Prune**, việc xóa yêu cầu mã băm hex 64 ký tự `review` được trả về bởi bước xem trước (`apply: true` kiểu cũ bị từ chối) và hỗ trợ giới hạn phạm vi theo từng dự án. Thao tác dọn dẹp được áp dụng sẽ bảo vệ các bản phát hành được nêu tên trong các bản ghi triển khai mới nhất và các lựa chọn stack đang hoạt động (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, cùng bằng chứng của worker hoặc consumer). Nếu lịch sử đó không khả dụng hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp thông thường sẽ từ chối thực hiện. Cơ chế bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động lưu giữ các artifact khôi phục và kiểm tra các bản triển khai ngoài luồng trước khi xóa.

Lưu giữ một artifact chỉ là một phần của quá trình khôi phục. Ứng dụng trước đó vẫn phải tương thích với schema hiện tại. Xem [Sẵn sàng cho môi trường production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và công cụ tài khoản thuộc về kho mã nguồn của ứng dụng. Omnitron cung cấp giao vận node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Không gian tên (namespace) lấy từ tên dự án đã đăng ký, chuyển thành chữ in hoa và thay thế các dấu câu bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó dùng một tiền tố tùy chỉnh.

Hợp đồng này cho phép một ứng dụng riêng tư tiếp tục đóng vai trò môi trường kiểm thử tích hợp mà không biến danh tính của nó thành một phần của framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là một điểm truy cập phía server/CLI: không đưa nó vào các bundle trình duyệt và để daemon lưu giữ thông tin xác thực giao vận trong vault của nó. Các pipeline CLI và Console thông thường vẫn là giao diện để chạy và theo dõi quá trình triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi đưa bản build vào giai đoạn chuẩn bị (staging). Để biết liệu nó có kích hoạt đúng ứng dụng dự kiến hay không, hãy kiểm tra riêng đích đã lưu và biên nhận thực thi. Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi sau.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải là tuyến đường dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện không có lần thử lại (retry) hoặc phần phụ thuộc nào. Đích này ràng buộc dự án, stack, ID node, commit của người vận hành, bản sửa đổi (revision) và digest của artifact. Node phải khớp với bước đó. |
| Đây có phải là yêu cầu đã được xem xét không? | `matchesDeploymentRequest` so sánh ID của lần chạy và Pipeline, bản sửa đổi định nghĩa dự kiến, đích và digest xem xét tùy chọn. Một lần chạy có tham số hóa (parameterized run) không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu lần chạy và bước Xec đơn lẻ đều thành công, mã thoát bằng không và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` khớp tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá có phạm vi (scoped discovery). Nó sẽ loại bỏ các hàng không liên quan từ các controller cũ vốn bỏ qua phạm vi. Một tuyến đường đã lưu không cấp bất kỳ thẩm quyền nào. Đối với trạng thái tiến trình hiện tại, hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai tách biệt |
| `omnitron release show <id>` | Kiểm tra chi tiết các commit, gate và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm hỏng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục tách biệt được định danh theo phiên bản gói và digest của artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Lỗi truyền tải, xác thực tệp lưu trữ hoặc kiểm tra đích đều giữ nguyên các tệp ứng dụng hiện có. Các bản phát hành đã kiểm tra (checked release) không bao giờ cài đặt gói khi được đưa tới. Đường dẫn bundle phát triển kế thừa tường minh có các bước kiểm tra cài đặt và engine riêng; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm tra bị từ chối.

Biên nhận cài đặt ghi lại SDK và payload ứng dụng không thay đổi, danh tính bên tạo (producer) và bên tiêu thụ (consumer), đích thực thi chính xác và ràng buộc chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Quá trình chuẩn bị không đánh giá (evaluate) module ứng dụng. Một mục đã cài đặt phải vượt qua kiểm tra biên nhận trước khi thực hiện nội soi khởi động (bootstrap introspection) hoặc thực thi script; một biên nhận bị thiếu hoặc bị sửa đổi không thể âm thầm biến nó thành một ứng dụng phát triển (development app).

Đối với mỗi node, tất cả các artifact được chọn phải được cài đặt và di trú (migrate) thành công trước khi xuất bản các định nghĩa khởi động mới. Nếu một quá trình chuẩn bị thất bại, không có ứng viên nào trên node đó được kích hoạt. Các bước di trú thành công trước đó có thể đã được commit: đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình xuất bản bảo toàn định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp máy chủ (host-upgrade contract) tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua thay thế tệp nguyên tử (atomic file replacement). Một bản chụp đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi quá trình xuất bản hoặc đăng ký thất bại. Quá trình xuất bản nhiều tệp có thể bị gián đoạn; bước kiểm tra trước nâng cấp máy chủ (host-upgrade preflight) sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được khôi phục về phiên bản trước; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Build trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã xuất bản của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | Mã SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ và HEAD phải khớp với nhau. |
| `commit` | Mã SHA đầy đủ của B, một commit khác là hậu duệ của A. Ref theo dõi remote cục bộ (remote-tracking ref) và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | Mã SHA-256 viết thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành sẽ build một bản chụp sạch từ ref theo dõi đã được xác minh, giữ nguyên bản checkout đã đăng ký cùng các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên chính sách đó cho các bước xem xét, chuẩn bị, kích hoạt và đối soát sau khi bị mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định khác.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc bàn giao backend (backend handoff), hãy xác minh riêng mọi [biên nhận mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử có chọn lọc, bản dựng issuer và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử có chọn lọc:** xem trước các cổng kiểm thử (test gate)
  mà một bản dựng sẽ chạy tại một revision đã ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (việc truyền `--test-scope <digest>` được trả về sẽ ràng buộc bản dựng với đúng
  tập lựa chọn đó; lưu ý rằng các bản sao nông (shallow clone) không có lịch sử `--test-base`
  sẽ không thể chứng minh được tập bị ảnh hưởng). Các dự án triển khai cổng có chọn lọc
  sẽ cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact từ producer cũng có thể
  áp đặt `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Bản dựng issuer và gói registry ngoại tuyến:** ủy quyền việc dựng bản phát hành cho
  một node issuer đã đăng ký bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch dựng bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản dựng issuer trên Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp
  một bản sao ngoại tuyến đã xác minh thông qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh subtree web ngoại tuyến và `sourceStamp` native:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản dựng web tĩnh lẫn `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact native.
- **Áp dụng SDK nội bộ hóa (vendored SDK) và chuẩn bị khôi phục:** đưa một revision Omnitron sạch
  vào dự án bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng nó thông qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một consumer stack sang bản phát hành registry SDK mới, hãy chuẩn bị
  snapshot khôi phục của nó bằng
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  sau đó kiểm tra token đã chuẩn bị thu được bằng
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` và `--check` loại trừ lẫn nhau, và `--previous` yêu cầu
  `--registry-artifacts`).

### Pool tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn lỗi `ChunkLoadError` khi người dùng giữ các tab trình duyệt mở xuyên suốt
các lần triển khai frontend, hãy lưu giữ các tài nguyên đã băm trước đó trong pool tài nguyên bất biến của máy chủ tại
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256
cho toàn bộ thư mục. Quá trình xuất bản sẽ từ chối các xung đột URL có nội dung byte khác nhau,
ghi lại một manifest đang chờ bền vững để phục hồi sau sự cố, và trả về phản hồi `404`
thực sự kèm `Cache-Control: no-store` cho các tài nguyên không tồn tại (không bao giờ trả về trang HTML
dự phòng của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward`
(theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)`, `publishLocalAssets` và
`verifyLocalAssets` (`LocalAssetProof`) từ
`@omnitron-dev/omnitron/operations`.

### Chuẩn bị gateway trong khi trang cũ vẫn đang phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu bước staging trong lần phân phối Files **đầu tiên**.
Từ một bản checkout controller đã dựng với chính sách ứng dụng đã được xem xét, hãy dừng
lại ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị sẽ xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động.
Một bản chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình
chuyển đổi `preserve` kiểm tra hạ tầng đang chạy cùng các cây nguồn và cây đích
đã được xem xét. Thao tác quay lại (return) cũng kiểm tra thế hệ đã chọn.

Nếu bản phát hành thay đổi một mô-đun OpenResty hiện có, cả hai đầu phải hỗ trợ
`--stage-gateway-lua`. Hãy đưa tham số này cùng với `--stage-direct-gateway` ở lần
chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644`
được phép thay đổi trong cây thư mục được mount. Thư mục này phải tiếp tục được mount ở chế độ chỉ đọc
trong cùng container gateway.

Trong thời gian dừng giữ lại (retained stop), bên nhận xác minh các byte đã mount, kiểm tra
cấu hình và cho phép một lần tải lại (reload) sau khi xác thực hợp lệ. Hệ thống phải quan sát thấy
các worker thay thế ổn định dưới cùng một tiến trình master. Cơ chế rào chắn bảo trì gateway sử dụng
Redis Lua compare-and-set trên các khóa deploy và notice, đồng thời cả nâng cấp máy chủ lẫn
triển khai ứng dụng đều xác minh `/` và `/api/main/health` (yêu cầu JSON
`status: "online"` và từ chối trang HTML dự phòng của SPA) dưới cùng một thế hệ gateway
và probe token. Quá trình điều phối triển khai ứng dụng sử dụng
`OmnitronProject.dispatchReviewedRelease` (ràng buộc bộ đếm lượt thử dùng một lần trên controller
để một lần điều phối bị gián đoạn có thể tiếp tục lại một cách an toàn đúng một lần, yêu cầu 3 lần
quan sát trạng thái khỏe mạnh mới cách nhau ít nhất 5 giây và xác minh `builder.sdk` cùng các handle
của worker pool); các lần triển khai Linux không giám sát cũng có thể được thực thi thông qua
`pnpm exec xec update deploy <policy>`. Nếu thiếu phản hồi hoặc các worker bị trôi lệch,
hãy giữ lại cả hai bản dựng, bản ghi dừng và nhật ký của bên nhận. Hãy đối soát
thao tác trước khi thực hiện hành động khác. Không lặp lại lệnh tải lại.

Nếu một lần tải lên gateway trực tiếp bị từ chối trước khi xuất bản, CLI bên nhận sẽ thoát
với mã `GATEWAY_UPLOAD_REFUSED` và giữ nguyên nhật ký bên nhận mà không sửa đổi
bộ chọn đang hoạt động (live selector) hay các ứng dụng đang chạy. Cả controller và CLI
bên nhận đều có thể xem xét một lần thử lại chỉ dành cho nội dung tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec
sẽ khôi phục các đầu vào staging ban đầu từ nhật ký chuẩn bị. Bước xem xét kiểm tra
yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang hoạt động
và bằng chứng từ chối (giao thức 1 kiểm tra bản tải lên bị từ chối duy nhất chưa bị chạm tới
khớp với kích thước archive và SHA-256; giao thức 2 xác minh niêm phong từ chối
có kiểu dữ liệu rõ ràng). Việc thử lại chỉ stage cây tĩnh mà không cài đặt lại ứng dụng,
không chuyển bộ chọn hay tải lại gateway.

Đối với một stack trên cây làm việc cục bộ có các container được giữ lại, hãy xem
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và
chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang được mount trực tiếp.
Sau khi khởi động nguội (cold boot) trên một stack cục bộ đã tắt không có bộ giám sát hạ tầng
đang hoạt động, trước tiên hãy xem xét các container được giữ lại bằng
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này
đánh dấu `coldGateway: true` và yêu cầu một `--review <digest>` tường minh để ghi lại
`retainedGatewaySha256`), sau đó chạy
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Việc xác nhận cold gateway vẫn giữ các ứng dụng ở trạng thái dừng (`savedStart: null`,
`launch: "separate-review-required"`) và không cấp phép khởi chạy, cập nhật SDK,
sao lưu hay di trú cơ sở dữ liệu.

`omnitron fleet publish-assets` lưu giữ riêng biệt các tài nguyên công khai bất biến.
Hãy chọn một node ID hoặc `--local` và cung cấp `--request` cùng với chủ sở hữu và
danh mục nguồn đã ghim. Biên nhận sẽ báo cáo các tệp đã thêm và đã tái sử dụng.
Điều này giúp các chunk đã băm cũ vẫn khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh bên nhận ẩn chạy dưới tài khoản dịch vụ đã đăng ký
với bộ mô tả tệp archive riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi xuất bản:
`omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và
bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và
thư mục khóa riêng tư, `omnitron fleet receive-static` truyền luồng và xác thực
archive qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối
ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp,
và `omnitron fleet gateway-operation` xử lý một lần xuất bản đã được phê duyệt. Hãy chạy
quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem
[hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Đối với các bản di trú PostgreSQL dạng bổ sung (additive) yêu cầu chuẩn bị một bản phát hành
quay lại tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình di trú
registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL
đã đăng ký (`xec migrate-release`), hãy xem
[Các bản di trú PostgreSQL bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ nạp từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ lỗi thời sẽ khiến bước kiểm tra tiền điều kiện (preflight) thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon đã fork được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp systemd giữ nguyên ràng buộc runtime của unit đã ghi nhận. Các kiểm tra tình trạng (health check) đặc thù của ứng dụng phải vượt qua sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một lần triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor có phạm vi rõ ràng khi nâng cấp một máy chủ đang chạy phần mềm khác.
