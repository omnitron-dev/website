---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Build từ các commit dự án và runtime được ghim cố định, xác minh artifact, chứng thực trên một stack và lưu giữ đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc build một artifact khỏi việc triển khai nó. Một bản phát hành
ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng
của mình. Quá trình build chạy trong các bản clone sạch và lưu trữ các gate, artifact
cũng như manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cấp cho build runner một reader riêng biệt. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo một bản phát hành.

Commit các phiên bản nền tảng chính xác trong danh mục pnpm của bạn cùng lockfile registry
tạo ra. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một
pnpm hook nhỏ cho repository tiêu thụ. Commit hook đó và lockfile đã cập nhật của nó.
Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng.
Từ workspace tiêu thụ:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các package được chọn và xác minh độ phân giải vật lý của chúng
trên các workspace importer. Một profile riêng tư dưới `.omnitron/dev-sdk` cung cấp
các ghi đè cục bộ và pnpm lock cho các lệnh cài đặt, chạy test thông thường và IDE.
Giữ lệnh tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn,
chờ các bản build thành công, sau đó làm mới các ứng dụng đang chạy bị ảnh hưởng có
chính sách theo dõi (watch policy) được bật trong stack cục bộ được chỉ định. Một frontend Vite có thể phục vụ
các module đã build của các package được chọn thông qua luồng HMR thông thường của nó. Bỏ qua `--stack`
để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng profile.
Tiếp tục lại với `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên,
nhưng trình theo dõi (watcher) là một tiến trình foreground: nó dừng khi lệnh đó thoát.

Việc thay đổi lựa chọn trước hết sẽ lưu giữ bản cài đặt dependency hiện tại và
các kết quả build trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với
các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác
các byte SDK trước đó mà không cần build lại hay phân giải dependency lần nữa. Đặt
cache trên một ổ đĩa phát triển có đủ dung lượng cho số byte lưu giữ được báo cáo.
Một lần build lại một lần tường minh hoặc một lần khởi động đã được rà soát cũng lưu giữ bản sao khôi phục
khi lựa chọn đã đang hoạt động. Một lần trúng cache Turbo vẫn có thể thay thế các tệp
trong thư mục đầu ra.

Đối với các cây `node_modules` từ `8 MiB` trở lên, các snapshot khôi phục dev và registry
sử dụng **định dạng ảnh khôi phục SDK 1** — hai tệp riêng tư (`data` là một luồng
tuần tự và `index` ghi lại các digest SHA-256 theo từng trang, digest tệp, mode,
dấu thời gian, thư mục và symlink). Việc khôi phục các snapshot định dạng 1 đòi hỏi một
CLI hỗ trợ định dạng ảnh 1 (các snapshot thư mục trước đó vẫn đọc được).
`omnitron sdk dev --prepared` đọc đồng thời bản cài đặt trực tiếp và ảnh khôi phục,
còn `preflightRuntimeRegistrySdks` kiểm tra trạng thái Git ngay từ đầu,
xác minh đồng thời tối đa hai SDK root và chia sẻ bằng chứng archive đã phân tích tất định
(`archiveScope`) giữa các trình đọc.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK nêu tên pha tiếp theo và
cung cấp thời lượng của pha vừa hoàn thành cùng với tổng thời gian đã trôi qua.
Bước kiểm kê (Inventory) đo lường các tệp được chọn. Bước lưu giữ (Retention) sao chép chúng và kiểm tra các
bản sao. Bước xác minh (Verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục.
Số MiB được báo cáo bao gồm các dependency và các kết quả được sinh ra.

Việc đọc tệp, kiểm tra đầu vào, băm biên nhận (receipt hashing), xác minh archive và các bản sao
độc lập chạy với mức độ đồng thời có giới hạn (sao chép song song các cây anh em qua các làn
dùng chung, băm trên worker-thread có thể hủy đối với các cây không tầm thường, và hạn mức file descriptor
dùng chung trong quá trình xác minh archive framework đã cài đặt). Các dòng tiến trình
báo cáo số tệp thông thường đã hoàn tất, liên kết tượng trưng và số MiB logic tối đa
một lần mỗi 2 giây trong quá trình `retain` và một lần tại `verify` (tính theo byte logic
bao gồm các ứng viên cache bị loại bỏ và các tệp được clone, không phải mức sử dụng đĩa vật lý).
Bằng chứng ghi lại nội dung, mode và liên kết tượng trưng theo thứ tự tất định.
Nếu việc sao chép thất bại, tất cả các trình ghi đang hoạt động đều hoàn tất trước khi thư mục staging riêng tư
bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lần ghi bị gián đoạn
mà không thể xác định được quyền sở hữu. Hãy dừng các bên tiêu thụ mã nguồn trước khi khôi phục; một
khoảng timeout không phải là bằng chứng cho thấy trình ghi cũ đã dừng.

Đối với một stack working-tree đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần
dừng cuối cùng của nó đã giữ lại hạ tầng. Lấy một bản rà soát khởi động mới trên trạng thái đã dừng
đó, rồi truyền digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ
ứng dụng đầu tiên được xác nhận sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị
mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý
HMR của riêng chúng (`watch: false`) được báo cáo riêng. Thêm `--no-watch` cho
một lần khởi động đã được rà soát duy nhất.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh.
Thêm `--explain` để chạy chẩn đoán ngoại tuyến so sánh metadata registry cục bộ,
revision/tree của bản checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và
`previous.identity` (nhận diện các biên nhận macOS cũ hơn là
`device-changed-without-uuid` — các biên nhận macOS mới gắn kết UUID volume APFS + inode
để các lần mount lại vẫn có thể xác minh được, và `verifyPreparedRegistryInputs` hỗ trợ
di chuyển khỏi các biên nhận số thiết bị cũ hơn) mà không cần liên hệ với chủ sở hữu thực thi
(`admission: "not-checked"`).
Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ hiện tại
của chủ sở hữu, bao gồm các chuỗi cập nhật runtime `local-sync` đã được chấp nhận được xác minh
thông qua đường cơ sở `registrySdk` chỉ đọc được ghi lại trong quá trình chuẩn bị
runtime cục bộ đã được rà soát (vốn phân giải ranh giới `registeredPath` được liên kết tới
`root` vật lý của nó và không bao giờ làm thay đổi biên nhận cài đặt hoặc cấp phép cho việc
chọn/khôi phục SDK).
Để xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn trong các
`staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không đổi mà không chạm tới
các stack khác, hãy chạy
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(hoặc `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Các revision của repository tiêu thụ trong `sdk reattest` và các bước chuyển đổi SDK chấp nhận các Git object ID
chữ thường đầy đủ ở dạng **SHA-1 (40 ký tự hex)** hoặc **SHA-256 (64 ký tự hex)**
khớp với `--show-object-format=storage` — các mã băm rút gọn và tag bị
từ chối, cả hai bản checkout trong một lần chuyển đổi hoặc rà soát tĩnh đều phải dùng cùng một
định dạng object tiêu thụ, và các revision của framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) vẫn là SHA-1 40 ký tự.
Khi kiểm tra các dự án cục bộ ngang hàng vốn ghim một phiên bản pnpm khác trong khi chạy
`sdk registry --prepare/--check/--review`, hãy đặt `OMNITRON_SDK_INSPECTION_PNPM` thành
một đường dẫn tuyệt đối tới tệp thực thi pnpm. Trong lần chuyển đổi registry có phạm vi **đầu tiên**
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` với
`--prepare` hoặc `--prepared --start-stopped` và chưa có biên nhận khởi chạy SDK trước đó),
trình lập kế hoạch có thể giữ lại một bản vá `@omnitron-dev/prism@<semver>` được commit chính xác
tại `patches/<name>.patch` (Git blob thông thường `<= 1 MiB`, được tham chiếu bởi
`pnpm-workspace.yaml` và được ghim bằng SHA-256 trong lockfile) để rollback sau khi
xác minh nghiêm ngặt trong bộ nhớ các phép thay thế văn bản LF chính xác trên tối đa 16
tệp `dist/**/*.js` / `dist/**/*.d.ts` (tổng `<= 8 MiB`); bản vá đã xác minh
xuất hiện dưới `plan.before.rollbackPatch` (được bao phủ bởi review digest), trong khi
bản phát hành ứng viên phải chuyển sang một phiên bản `@omnitron-dev/prism` và
commit framework khác mà **không** có bản vá `@omnitron-dev/*` nào. Xem
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md).
Sau khi dừng các ứng dụng sử dụng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Hình thức phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các package npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với frozen registry lockfile. |
| Các archive SDK đã commit | `omnitron sdk vendored` | Các Git blob của archive, mã băm lockfile, các tệp package đã cài đặt và các dependency framework bắc cầu đều khớp. |

Đặt `omnitron.release.frameworkInput` trong manifest package gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với một bản phát hành vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` cùng với repository mã nguồn để tái tạo. Trình build sẽ kiểm tra các archive trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Xây dựng lại artifact {#rebuilding-an-artifact}

Một bản build có mục tiêu sẽ phân giải cùng các tên stack như daemon. Nó đọc
`omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch,
sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra
trùng tên. Việc chọn artifact, các chương trình di chuyển cơ sở dữ liệu và các tệp tĩnh của gateway
đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng bản build.

Hãy đăng ký thư mục chứa cấu hình ecosystem. Trình build sẽ
clone toàn bộ repository tại commit được chọn và đọc cấu hình này
từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit
gần nhất đi ngược lên tới thư mục gốc của repository. Thư mục chứa lockfile đó quản lý
việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể
dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong
`project.directory`.

Khai báo `@omnitron-dev/titan` là một runtime dependency của mọi ứng dụng
bootstrap. Trong quá trình đóng gói, trình build phân giải điểm vào công khai của nó
bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi một
workspace cha sẽ không vượt qua bước kiểm tra này trước khi archive được ghi.

Build từ các commit dự án và framework sạch cùng với các lockfile đã check-in và
trình quản lý gói được ghim cố định của chúng. Dấu thời gian build trong một package framework sạch chính là
thời điểm commit; bản ghi phát hành lưu lại thời điểm bản build thực sự chạy. Một bản xuất mã nguồn
không có metadata Git có thể cung cấp `SOURCE_DATE_EPOCH` tính bằng số giây Unix nguyên
cho dấu thời gian build. CI so sánh mã SHA-256 của hai archive được biên dịch và
đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi
sẽ làm thay đổi mã băm.

Các mã băm archive bằng nhau xác định các byte được chuyển giao. Tự chúng không xác định
một tiến trình đang chạy, cũng không chứng minh rằng các native dependency được build cho macOS sẽ chạy được trên
Linux. Hãy sử dụng biên nhận khởi chạy và runtime của máy đích khi kiểm tra một stack.

### Chọn nơi lưu trữ build {#choose-build-storage}

Trình build gốc, danh mục phát hành, việc kiểm tra artifact và dọn dẹp đều sử dụng
cùng biến `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành sẽ nằm trong
`$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Đặt biến này trong
môi trường của cả controller lẫn CLI để đưa các bản checkout mã nguồn,
các build dependency đã cài đặt, log và artifact lên một ổ đĩa chuyên dụng.

Trước tiên hãy tạo các thư mục trên một ổ đĩa build đã được mount. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng
sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn mount thay thế hay tự động lùi về
đĩa hệ thống. Các kết quả build tạm thời sử dụng một thư mục riêng tư duy nhất
bên dưới thư mục tạm gốc của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows).
Mỗi tiến trình con nhận thư mục riêng tư đó; việc hoàn tất bình thường, thất bại hay
hủy bỏ đều xóa nó đi. Việc chấm dứt đột ngột tiến trình build có thể để lại
dữ liệu nháp. Hãy giữ đường dẫn thư mục tạm gốc ngắn gọn khi các bài test tạo Unix
socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm thời.

Việc chọn nơi lưu trữ thuộc về máy chủ. Các ghi đè biến môi trường theo từng bản build không thể
thay đổi các đường dẫn này. Việc thay đổi thư mục không tự động di chuyển danh mục hiện có:
hãy bảo toàn các artifact và bản đăng ký của nó, đồng thời điều phối mọi việc di dời với
các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng
thiết lập đó thông qua quá trình kích hoạt thông thường đã được rà soát.

### Kiểm định một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các dependency trong từng bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm đã được dự án ghim sẵn. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của một bản checkout khác cũng sẽ tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng việc khớp lockfile không biến nó thành bản cài đặt của bản checkout này. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, hãy chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` khi cài đặt nếu kho lưu trữ đã có sẵn mọi gói cần thiết. Thiếu một gói là điều kiện tiên quyết không đạt. Giữ nguyên lockfile, các bước kiểm tra tính toàn vẹn của tệp lưu trữ và các build script được phép. Chạy trực tiếp binary kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm vào thông thường của trình quản lý gói đã vượt qua. Các native dependency phải khớp với Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện có trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự kiến và sử dụng trình tạo bản dựng (builder) hiện có. Nó tạo các bản clone mới, cài đặt từ frozen lockfile và ghi lại các gate cũng như artifact đã khai báo. Đối với các tệp lưu trữ framework được vendor, hãy cung cấp đầy đủ revision nguồn của chúng cùng một repository cục bộ chứa revision đó; builder sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã/khai báo phụ trợ, với chế độ đọc cache của Turbo bị tắt. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi tệp lưu trữ đã commit trước khi cài đặt ứng dụng hoặc chạy các gate. Một Git repository cục bộ là nguồn được hỗ trợ và không yêu cầu phải push.

Các bản dựng gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK cũ hơn, hãy giữ các công cụ dựng mà revision đó yêu cầu trong biến `PATH` của builder cô lập. Nếu các build script của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản dựng đã khai báo của gói trong cùng một image, với cùng `PATH` và chính sách mạng, trước khi kiểm định toàn bộ bản phát hành. Biên nhận của bản dựng đầy đủ sẽ xác định các artifact kết quả.

Một thư mục controller cô lập giúp tách các đăng ký kiểm định và đầu ra khỏi registry của một controller đang chạy. Tạo một thư mục mới cho lần thử này, giữ daemon của nó ở trạng thái dừng và sử dụng cùng thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, vốn có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có (phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng cả hai. Trường tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ tên các `omnitron.release.gates` đã khai báo sang thời hạn tính theo số phút nguyên (`1..1440`, mặc định `120` phút, được ghi nhận trong mỗi `GateOutcome.timeoutMs`). Builder xác minh tên gate trong `package.json`, thời hạn timeout, các đầu vào Git `omnitronEsbuildRecovery` và nội dung script — cũng như sự hiện diện/loại của `scripts/gates.mjs` — đối chiếu với Git commit đã ghim sau khi cài đặt và trước **mọi** gate script để các lifecycle hook không thể làm thay đổi chính sách gate sau khi checkout. Nếu không có cả hai, manifest sẽ ghi nhận `not-run`; bản thân một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` chỉ cô lập trạng thái của controller, không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra bảo toàn đồ thị dependency production được cài đặt từ frozen lockfile của nó. Cơ chế tái sử dụng bản dựng sẽ băm các quy tắc pnpm override đang có hiệu lực, thứ tự của chúng và nội dung các tệp lưu trữ override cục bộ. Do đó, các tệp kèm phiên bản cụ thể, alias, selector theo gói cha và việc loại bỏ dependency đều tham gia vào cùng một danh tính bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Thay đổi byte của tệp lưu trữ tại cùng đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại một đường dẫn tạm khác thì không. Các tệp lưu trữ override cục bộ phải nằm bên trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Gói mã nguồn cài đặt được bằng npm là một đầu ra khác. Các dạng override được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm nhắm vào dependency con trực tiếp, trong khi override lồng nhau của npm còn ảnh hưởng tới các dependency con cháu sâu hơn. Omnitron từ chối thực hiện chuyển đổi không được hỗ trợ thay vì nới rộng phạm vi tác động của nó. Các tệp lưu trữ cục bộ kèm phiên bản cụ thể cũng yêu cầu đường dẫn bản phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt và được xác minh cho mục tiêu đã chọn. Nó không nới lỏng các bước kiểm tra mã nguồn, lockfile, tệp lưu trữ hay xét duyệt runtime. Xem thêm [ngữ nghĩa override gốc của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa override của npm bundle](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính repository khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ repository trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy sử dụng Git credential helper hoặc SSH agent để xác thực. Các bản dựng phát hành sẽ từ chối những URL remote chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi clone hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn repository cục bộ vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng sẽ được báo cáo là **manifest không hợp lệ**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn tất. Catalog sẽ giữ lại không công bố metadata thô của nó, bao gồm cả các manifest của bên tạo được nhúng bên trong. Quá trình xét duyệt kiểm tra các danh tính tương tự mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục một manifest gốc đã được xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng trên controller từ CLI hoặc **Releases → Build** trong Console. Cả hai đều gửi tới cùng một dịch vụ Netron. ID tác vụ trả về giúp nhận diện công việc xuyên suốt các client. Đóng client vẫn giữ tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, slot dựng và khả năng hỗ trợ xuất bản. Hộp thoại dựng của Console đọc cùng các khả năng đó và tôn trọng các controller cũ chỉ có một builder độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Mặc định controller khởi chạy tối đa hai bản dựng, hoặc một bản dựng trên builder đơn CPU. Đặt `releaseBuildConcurrency` trong cấu hình instance để phù hợp với năng lực CPU, bộ nhớ, ổ đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Hủy một tác vụ đang xếp hàng sẽ loại bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, log, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy hiển thị trong chế độ xem **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên toàn bộ các dự án. Người vận hành có thể hủy một tác vụ. Người xem có thể kiểm tra tiến độ của nó. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn thành được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại.

#### Triển khai một bản phát hành đã kiểm định {#deploy-a-qualified-release}

Hãy dựng trên một máy khớp với môi trường thực thi mục tiêu, bao gồm tệp thực thi Node, ABI và libc. Điểm vào tiền cảnh `release build` hỗ trợ các CI builder cô lập không có controller đang hoạt động. Một kho lưu trữ bản phát hành tương thích S3 dùng chung đã cấu hình sẽ chuyển các bản phát hành đã kiểm định giữa builder và controller. Chỉ mục (index) được xuất bản sau khi toàn bộ các byte đã được tải lên đầy đủ. Các trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và commit một chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời với những bản dựng khác nhau dưới cùng một ID không thể ghi đè payload đã thắng. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất vào chỉ mục hiện tại. Trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Nâng cấp các controller thực hiện xuất bản hoặc tải về từ kho lưu trữ dùng chung trước khi bật tính năng ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ nguyên định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa sẽ xuất bản một snapshot định dạng 2 đã xác minh. Các ứng dụng đã cài đặt trước đó sử dụng lựa chọn cục bộ của chúng. Endpoint S3 phải hỗ trợ conditional PUT và strong ETag.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo một đích đến đã được cấu hình. Cả hai client gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các gate đạt và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra tác vụ và sử dụng `release push <id>` để đối soát bản dựng đã hoàn tất. Một builder cô lập vẫn có thể chạy bản dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã được cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận một lựa chọn từ catalog hoặc một release ID chính xác. Bước kiểm tra ban đầu chỉ đọc. **Fetch and verify** truyền một bản phát hành còn thiếu vào catalog của controller và lặp lại bước xét duyệt mục tiêu. Quá trình chuẩn bị cũng dàn sẵn các tệp lưu trữ đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau khi yêu cầu cùng một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống đó. Một thư mục cục bộ chưa hoàn tất được giữ nguyên để phục vụ điều tra. Lệnh `stack start --release` tường minh có thể tự tải về từ kho lưu trữ đã cấu hình. Cơ chế tự động khôi phục sử dụng lựa chọn đã được cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Một lượt truyền đã hoàn tất hoặc nguồn cấp tiến độ không khả dụng không đồng nghĩa với việc quá trình khởi chạy đã ổn định hoàn toàn. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Việc rollback sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác xét duyệt và khởi chạy. Kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu bền vững.

Các slot dựng và lease triển khai bảo vệ những tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập với nhau. Các bản triển khai bất biến (immutable deployment) chờ tối đa năm phút cho một tiến trình ghi đã xác định trên cùng một node dùng chung. Đặt `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong phần khai báo stack. Giá trị bằng 0 sẽ báo cáo xung đột ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm dụng cùng stack đang nắm giữ nó. Các node đã chiếm giữ khác sẽ được giải phóng trong khi chờ. Một bước xét duyệt mới diễn ra trước thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được phân giải đòi hỏi phải kiểm tra. Tất cả các node mục tiêu phải có thể kết nối được để chiếm giữ lease của chúng cho một bản triển khai bất biến.

Thiết kế control-plane mô tả các ranh giới quyền sở hữu và các kịch bản lỗi cho các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi nhận Git package sở hữu của nó trong
`artifacts[].packageSource`. Ánh xạ `migrations` xác định các tệp migration được
theo dõi; `migrationPrograms` xác định các entry module được khai báo tường minh,
bao gồm các registry có tên tệp không chứa `migrations`.

Mỗi entry được khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256, cùng với
đường dẫn đã biên dịch và SHA-256 từ closure thực tế đã đóng gói. Bộ build sử dụng
cùng quyền sở hữu cơ sở dữ liệu và các ghi đè stack như khi triển khai. Với `--for <stack>`,
nó ghi nhận các khai báo của stack đó. Khi không có stack nào được chọn, nó kết hợp
các stack đã cấu hình và từ chối các binding xung đột. Nó xác minh các tệp vật lý
và các byte mã nguồn đã commit mà không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong cơ sở dữ liệu,
cũng không kiểm kê mọi tệp mã nguồn được import. Một registry có thể thay đổi khi thêm
migration; dấu vân tay (fingerprint) của nó tách biệt với ánh xạ tệp migration bất biến.
Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh phần thân migration đã áp dụng
với lịch sử cơ sở dữ liệu. Các ứng dụng được import giữ nguyên bản ghi của bên tạo.
Bản ghi bị thiếu trong một artifact cũ hơn có nghĩa là **unknown** (không xác định), và
một ánh xạ tệp migration rỗng không chứng minh việc không có các chương trình migration.

### Kiểm tra archive mà không chạy nó {#inspect-an-archive-without-running-it}

Sử dụng entry point công khai `@omnitron-dev/omnitron/release-archive` khi công cụ
cần kiểm tra các module đã biên dịch, tệp nhị phân native hoặc tài nguyên tĩnh ngoại tuyến:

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
với store đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo và đích ban đầu
của nó, closure đã xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu.
Store mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng việc tải bản phát hành, giải nén có giới hạn và xác minh
toàn bộ closure. Nó chấp nhận một đích khác với máy thực hiện kiểm tra và
không bao giờ import mã ứng dụng, khởi động owner hay ghi nhận một lượt cài đặt.
Các tệp được yêu cầu phải là các thành viên vật lý thông thường. Việc băm được thực hiện theo luồng (stream);
`includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu.
Có thể yêu cầu tối đa 64 tệp, ngoài launch entry. Các bản sao nháp riêng tư
được xóa dù thành công hay thất bại. Các giới hạn tài nguyên hiện có của trình xác minh
toàn bộ cây tệp vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối chiếu với manifest đáng tin cậy, chứ không chứng minh quyền triển khai,
việc vượt qua các cổng phát hành, hành vi ứng dụng hay tính an toàn của migration. Một archive cũ
không ghi nhận compiled launch, closure hoặc đích sẽ bị từ chối. Trình tải
dùng chung xác minh tất cả archive trong bản phát hành đã chọn, do đó một artifact
cùng cấp bị thiếu hoặc hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp đích thực thi {#match-the-execution-target}

Một archive ứng dụng được kiểm tra chứa mã đã biên dịch, các dependency production,
các gói optional đã cài đặt và các peer đã phân giải của nó. Hãy build nó với hệ điều hành,
kiến trúc, tệp nhị phân Node và libc đích. `omnitron release show <release>` và
**Releases → Built with** hiển thị đích này. Các manifest cũ hơn hiển thị *Target not
recorded*. Đầu ra JSON cũng bao gồm digest của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bootstrap adapter của riêng mình. Việc cài đặt cục bộ và từ xa
bảo toàn cùng một đồ thị dependency đã lưu trữ: các byte gói, peer,
optional dependency và danh tính module vẫn giữ nguyên như khi được build chấp thuận.
Một owner được cập nhật độc lập cung cấp giám sát tiến trình và chính xác tệp thực thi Node;
nó không thay thế các gói Titan hoặc Omnitron của ứng dụng.
Commit của SDK ứng dụng và commit của owner là các danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng cơ chế giải nén archive có giới hạn và xác minh closure.
Trước khi thực thi, chúng xác minh digest và kích thước archive, compiled launch entry,
đồ thị gói riêng tư, toàn bộ payload, đích và các tùy chọn Node được phép. Quá trình phân phối
được kiểm tra chạy ngoại tuyến, không cài đặt dependency hay liên kết lại đồ thị.
Nếu không khớp, thao tác sẽ bị từ chối kèm nguyên nhân; hãy build lại cho đích yêu cầu
hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một archive đã cài đặt.

Việc chấp thuận từ xa và phân phối được kiểm tra đều sử dụng cùng một probe của native owner
đã được xác thực. Nó xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime được niêm phong và
giao thức thực thi thường trú Netron riêng tư 1. Probe đo lường đích bằng
tệp thực thi Node thực tế của owner, độc lập với controller và shell đăng nhập SSH.
Quá trình chấp thuận so sánh nền tảng, kiến trúc, phiên bản Node, native ABI,
SHA-256 của tệp thực thi và libc với bên tạo của từng artifact. Một framework commit
trùng khớp không thể thay thế bằng chứng này; các framework commit khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó;
owner cung cấp execution binding. Owner ID, PID và controller epoch được
kiểm tra trước khi phân phối, đăng ký và khởi động.
Giao thức không xác định, daemon gắn cặp hoặc quyền cấp đã thay đổi sẽ khiến thao tác bị từ chối.
Các kiểm tra này bảo toàn các yêu cầu hiện có về vai trò và cô lập bên nhận (recipient-fencing);
chúng không phải là một giao dịch xuyên node. Một owner cũ hơn có thể chạy SDK tương thích
của chính ứng dụng mà không cần tuyên bố các khả năng launch-receipt mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với
giá trị được ghi nhận trong archive. Các đường dẫn module, loader và preload bổ sung không thể
được chứng thực. Quá trình xác minh bootstrap bản phát hành kiểm tra các cây Git theo từng lô
có giới hạn, xác minh ứng dụng đóng băng tính `treeSha256` trong một lượt duy nhất
(và các lần khởi chạy kiểu classic bỏ qua bước xác minh dư thừa trước khi nội suy), và sau khi
khởi động, owner xác minh entry point ứng dụng, runtime và cây tệp đã cài đặt.
Biên nhận khởi chạy (launch receipt) giúp CLI và Console phân biệt lịch sử phân phối với
bản phát hành mà tiến trình thực sự đang chạy.

### Diễn giải một lần khởi động từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Node tiếp nhận đã khởi động ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy (launch receipt) của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe ứng dụng trước khi lặp lại lệnh khởi động.

Controller có thể đọc chẩn đoán theo phạm vi của bên nhận sau khi mất phản hồi SSH. Nó phân biệt giữa kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi động một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô được giữ lại trên node tiếp nhận.

Quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra duy nhất chưa hoàn tất là các probe sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi bản checkout của lập trình viên.
Bản phát hành được chọn của nó xác định archive và manifest dùng cho các lần khởi động sau này.
Cấu hình của dự án đã đăng ký vẫn cung cấp thư mục làm việc,
môi trường, vị trí dữ liệu và hạ tầng của stack. Một stack chưa từng chọn
bản phát hành nào sẽ tiếp tục khởi động từ working tree của nó.

Quá trình chấp thuận so sánh các đầu vào mã nguồn của cấu hình với commit của bản phát hành.
Các lệnh import tương đối có thể trỏ tới các cấu hình đồng cấp hoặc tệp dùng chung ở bất kỳ đâu trong
cùng repository; các tệp đó và các thư mục cấu hình được đóng gói đều tham gia
vào kiểm tra này. Một liên kết tượng trưng (symbolic link) được sử dụng và đích đã phân giải của nó đều tham gia:
chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte hiện tại
giống hệt. Mọi liên kết được sử dụng phải được theo dõi, bao gồm các liên kết trong đường dẫn thư mục;
đích đã phân giải của nó phải nằm trong cùng repository và không thể là một đầu vào mã nguồn
bị bỏ qua (ignored). Các quy tắc tương tự áp dụng cho các liên kết được sử dụng bởi các tệp cấu hình được đóng gói.
Các liên kết không được theo dõi hoặc thoát ra ngoài, các đích bị bỏ qua, mã được import từ bên ngoài repository,
và mã nguồn nằm trong một Git submodule không có binding đã xác minh riêng sẽ bị từ chối chấp thuận.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập hợp
các tệp được kiểm tra. Các tệp runtime bị bỏ qua thông thường, chẳng hạn như secret cục bộ trên máy được đọc
tường minh bởi cấu hình, vẫn là các đầu vào runtime có byte không được xác minh
đối chiếu với commit của bản phát hành. Ngoại lệ này không làm cho mã import bị bỏ qua hay
đích bị bỏ qua của một symlink được sử dụng trở nên hợp lệ để chấp thuận. Một biên nhận mã nguồn không chứng thực mọi
tệp hoặc dịch vụ bên ngoài mà mã cấu hình đáng tin cậy có thể đọc.

1. Build bản phát hành dự án cho đích thực thi cục bộ. Mỗi ứng dụng
   cần một entry đã đóng gói và một đồ thị dependency production hoàn chỉnh. Các ứng dụng
   bootstrap phải tự phân giải Titan và Omnitron adapter tương thích của riêng mình. Theo mặc định,
   bootstrap được đóng gói là `dist/bootstrap.js`. Đặt `releaseEntry` của ứng dụng
   để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị xác minh các archive và dàn dựng chúng vào một thư mục riêng tư.
   Nó có thể chạy trong khi stack đang phục vụ lưu lượng. Một lần chuẩn bị thành công có thể
   báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp
   đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn dùng mã trước đó.
   Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"`
   có nghĩa là controller cần các khai báo từ ứng viên cụ thể này trước khi
   có thể rà soát việc bảo toàn. Quản trị viên chạy
   `omnitron topology refresh <project> <stack> --release <release>` trong khi
   bản triển khai hiện tại vẫn đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng ứng dụng.
   Kiểm tra lại việc chấp thuận và chạy `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   để rà soát các tài nguyên thực tế trước khi
   lên lịch dừng. Một vị trí đặt (placement) yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các
   container stack khác tiếp tục chạy, hãy rà soát
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó
   thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các ứng dụng,
   tắt tự động tiếp tục và bảo toàn quyền sở hữu hạ tầng cũng như
   bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ
   `--keep-infrastructure` khi kế hoạch đã rà soát bao gồm việc gỡ bỏ container.
   Giữ lại bản phát hành trước đó hoặc working tree sẵn sàng cho việc khôi phục.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   tính sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một lần khởi động thông thường
   tiếp theo, bao gồm cả khi khôi phục controller, sẽ chọn cùng manifest đó. Các lần tải lại
   dự án bảo toàn release entry vật lý.

Controller lưu trữ ID đã chọn và SHA-256 của manifest trong SQLite. Owner
giữ các ứng dụng ở trạng thái cô lập (fenced) trong khi định nghĩa của chúng thay đổi. Nếu owner mất
một xác nhận (acknowledgement) trong lúc chuyển đổi, hãy kiểm tra stack trước khi phát lệnh
khởi động tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn việc khởi chạy.

Trước khi kiểm thử khôi phục sự cố controller, hãy kiểm tra xem
`execution.recovery.status` có là `ready` cho thế hệ mới hay không. Việc dừng hoặc
khởi động một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố xảy ra trước
khi có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của mình và
supervisor chờ đối soát. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để hoàn tác (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng
lệnh khởi động đó với ID bản phát hành trước. Nếu nguồn ban đầu là
working tree, hãy sử dụng `omnitron stack start <project> <stack> --working-tree`.
Lựa chọn này ảnh hưởng đến các lần khởi động lại sau. Các migration cơ sở dữ liệu, lượt ghi bên ngoài và
các sự kiện đến trong thời gian ngừng hoạt động cần có kế hoạch tương thích và khôi phục
riêng. Việc hoàn tác mã nguồn không khôi phục dữ liệu đó.

Việc ghim cục bộ yêu cầu một execution owner độc lập đã kết nối trên macOS hoặc Linux
và digest của tệp thực thi Node được ghi nhận tại thời điểm build. Một allocation thuộc sở hữu của controller khác
sẽ lấy bản phát hành của nó từ controller đó. Một gateway cục bộ đang phục vụ một thư mục tĩnh
working-tree có thể thay đổi sẽ không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng
phụ thuộc vào một script hoặc symlink nằm ngoài archive phải đóng gói dependency đó
trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy áp dụng cùng quy trình chuẩn bị release, dừng đã kiểm duyệt và khởi động tường minh khi một stack cục bộ thêm hoặc gỡ bỏ ứng dụng. Một stack phát triển chưa ghim phiên bản sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố khả năng `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận release của Console sẽ hiển thị những mục đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi release được chọn thay đổi.

1. Giữ lại cấu hình trước đó, release và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và release mới, bao gồm đầy đủ archive của producer cho bất kỳ ứng dụng nào được nhập vào. Chỉ riêng mã băm script của một worker dùng chung không đủ để ghim SDK mà nó import.
2. Kiểm duyệt và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả các ứng dụng đã bị gỡ khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi cơ sở dữ liệu và các container khác của nó cần được giữ nguyên.
3. Khởi động release mới một cách tường minh. Owner sẽ xác minh chính xác các generation đã dừng, hủy các trình theo dõi mã nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các mục đăng ký nằm ngoài đồ thị đích. Sau đó nó tiếp nhận quá trình khởi động theo thứ tự phụ thuộc như bình thường. Nhật ký, artifact và hạ tầng đều được giữ nguyên.
4. Xác minh release quan sát được và trạng thái hoạt động của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại thao tác khởi động đã chọn một cách tường minh. Quá trình khôi phục nguội đọc cùng lựa chọn trong SQLite. Quá trình khởi động hệ thống và tự động tiếp tục không bao giờ tự ý gỡ bỏ các ứng dụng được giữ lại.

Để rollback, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh release trước đó của nó. Các mục đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ các artifact đã niêm phong ban đầu đó. Một kế hoạch đã cũ, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; nó không được coi là một lần gỡ bỏ thành công.

Đối với các mở rộng một ứng dụng có thể hoàn tác trên bên nhận có công bố `stoppedStackReconciliation`, lệnh `omnitron stack check-release` và `omnitron stack start` chấp nhận `--infrastructure preserve --add-application <name>` (cho một ứng dụng độc lập không có phụ thuộc khởi động hoặc migration) và `--return-expansion <digest>` (cùng với `--deployment-review`) để quay lại trạng thái ban đầu một cách gọn gàng.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn yêu cầu một lần dừng đã kiểm duyệt đối với toàn bộ ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không kiểm duyệt các dịch vụ dùng chung bị ảnh hưởng.

### Chế độ phát triển và release được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây thư mục làm việc đã đăng ký hoặc từ một release được chọn. Một host cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không hàm ý rằng mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính release quan sát được và điểm vào (entry point) của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. `stack start --working-tree` thay đổi các lần khởi chạy sau cho toàn bộ ứng dụng trong đó và yêu cầu dừng có kiểm duyệt đối với stack đó. `project reread` bảo toàn release đã chọn. Hiện tại không có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã cây thư mục làm việc và mã release. Không tự ý thay thế payload đã cài đặt hoặc định nghĩa lại một mục nhập owner một cách riêng lẻ để mô phỏng điều này: làm vậy sẽ bỏ qua cơ chế lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu trữ bền vững trong các bước khởi động, đọc lại và chẩn đoán, cùng với quá trình chuyển đổi owner giới hạn phạm vi trong các ứng dụng được chọn. Nó phải bảo toàn danh tính của các tiến trình khác, chịu được gián đoạn controller và giữ lại nguồn trước đó để rollback. Cho đến khi hợp đồng đó được triển khai và thẩm định đạt chuẩn, một stack chứa các dịch vụ khoa học dùng chung hoặc dịch vụ production không được chuyển sang chế độ phát triển chỉ để sửa lỗi frontend.

### Sử dụng một ứng dụng từ dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một release của producer được build độc lập. Release của producer phải đã tồn tại sẵn trong kho lưu trữ release của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng mã băm đó trong mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị này vào cấu hình của consumer:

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

Build consumer bằng lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các gate của producer, kích thước và mã băm archive, điểm vào đã đóng băng, nguồn package và đích thực thi. Một archive cũ không có các bản ghi đó sẽ không thể được nhập vào. Một bí danh (alias) bên phía consumer chỉ đổi tên ứng dụng trong stack của nó; nó không build lại archive hoặc thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer cùng archive của nó, nhờ vậy nó vẫn tự chứa đầy đủ ngay cả khi release độc lập của producer sau này bị xóa khỏi kho lưu trữ. Các lần nhập lồng nhau bảo toàn mọi tham chiếu producer và các kết quả gate độc lập của từng producer.

Trong **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem repository và commit của producer, commit SDK, đích thực thi và chuỗi manifest. Đầu ra dạng văn bản và JSON của CLI hiển thị cùng thông tin nguồn gốc theo từng ứng dụng như vậy. Các trường nguồn ở cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các dữ liệu đầu vào build đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập vào hiện sử dụng quy trình cài đặt release **cục bộ** đã xác minh. Hãy chuẩn bị và chọn release của consumer như đã mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong archive. Thư mục làm việc mặc định của nó là package đã cài đặt. Một giá trị `cwd` tường minh có thể trỏ tới dữ liệu có thể thay đổi ở bên ngoài, nhưng không được đưa trở lại mã runtime hoặc các phụ thuộc từ một bản checkout phát triển. Một mục nhập `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật trình theo dõi (watcher).

Quá trình chuẩn bị xác minh mã nguồn mà không thực thi bước bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết (topology) vẫn chưa được biết cho đến khi phần khai báo của nó khả dụng thông qua vòng đời ứng dụng thông thường; một lượt nhập chưa được phân giải sẽ được báo cáo tường minh. Khi thay thế một release đang được chọn, các kiểm tra migration sẽ so sánh package thực tế của producer và các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được nhập vào sẽ bị từ chối trước khi có thay đổi về cấp phát tài nguyên hoặc đăng ký. Thao tác này cần các khai báo triển khai do producer thu thập và một owner từ xa tương thích; một lượt nhập cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy package đã xác minh nhưng không báo cáo biên nhận khởi chạy. Release được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không có thông tin nào trong số đó được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn một release artifact vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong một artifact của ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng đã ghim có tên `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không nên khởi động tiến trình web nào. Trình build release sẽ bao gồm artifact được tham chiếu, kiểm tra khai báo mount và ghi nhận bất kỳ chương trình migration nào đã khai báo. Việc build release consumer đầu tiên không yêu cầu stack đang chạy hay bản cài đặt consumer có sẵn nào.

Trước khi khởi động stack, hãy chuẩn bị và chọn release của consumer. Omnitron xác minh payload đã cài đặt và gắn (mount) thư mục của nó ở chế độ chỉ đọc tại `target`. Phần chẩn đoán stack trong CLI và Console nêu tên ứng dụng, dịch vụ và đích vẫn đang chờ được chọn. Cấu trúc liên kết (topology) có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để liên kết đầu ra bền vững của mình với các byte đã được tiếp nhận cho lần khởi chạy đó. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider khởi tạo. Điều này không thêm phụ thuộc vào Omnitron cho chính Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn cho phép khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo nguồn gốc không xác định hoặc từ chối thao tác yêu cầu thông tin này. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Những lỗi này không bao giờ trở thành ngữ cảnh không khả dụng (`unavailable`). Các tiến trình con bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng một bản cài đặt đã kiểm tra. Môi trường phát triển trên cây thư mục làm việc vẫn giữ đường dẫn nạp thông thường.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập vào giữ nguyên release, manifest, archive, commit dự án và commit SDK của producer ban đầu. Consumer ghi lại riêng release được chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và quá trình tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới release được chọn đó và giữ lại từng producer ban đầu trong bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một release consumer không bị nhầm lẫn là các lần triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu. Các lượt nhập từ xa vẫn chịu sự chi phối của các giới hạn triển khai đã mô tả ở trên.

`ownerAttestation` được đặt tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy từ process-owner hay cơ chế xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn không được báo cáo. SDK của ứng dụng không thể tự thêm các khả năng owner không được hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Thao tác này xác minh chính điểm vào thực tế của script; biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản package không thể thay thế cho việc này. Các DTO phía trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hay tiến trình. Việc phân tích cú pháp chỉ kiểm tra tính hợp lệ của sáu trường danh tính; nó không tiếp nhận một artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một bộ thu thập dữ liệu, hãy commit một phiên thu nhận dữ liệu (ingestion session) kèm ngữ cảnh này trước khi mở một luồng bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước tiếp theo. Không gắn nhãn lại các dòng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime của bộ tổng hợp hiện tại. Hãy thể hiện tường minh các bằng chứng lịch sử bị thiếu.

### Đóng gói một release đặc thù theo dự án {#package-a-project-specific-release}

Sử dụng điểm vào headless `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest đã ký riêng hoặc các artifact native. Điền vào một thư mục staging mới các tệp đã được phê duyệt, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi archive cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, giữ nguyên các bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ release hiện có khi hai trình build hoàn thành cùng một lúc.

## Xây dựng và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của nó. Commit dự án được chọn quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một importer của workspace. Controller phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ gốc với giá trị băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng và kiểm tra các tệp gói đã cài đặt. Không cần một bản checkout Omnitron nằm cạnh. Các tệp lưu trữ phải chứa `gitHead` đầy đủ; các gói cũ hơn không có bằng chứng đó sẽ không thể xác định commit framework của chúng. Thông tin xác thực registry thuộc về cấu hình trình quản lý gói, không nằm trong manifest bản phát hành.
- **Các tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tệp tarball framework cục bộ trong Git. Cung cấp commit nguồn chính xác bằng `--omni-commit <sha>`. Trình tạo bản phát hành sẽ tự dựng độc lập commit đó từ nguồn đã chọn, so sánh nội dung gói với các tệp lưu trữ, kiểm tra giá trị băm SHA-512 trong lockfile của chúng và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ hay tên nhánh cụ thể. Một manifest do dự án sử dụng viết ra tự nó không thể xác thực nguồn gốc gói.
- **Checkout liên kết.** Để phát triển framework, trỏ các liên kết workspace tới một bản checkout Omnitron duy nhất. Controller dựng các gói được liên kết từ bản clone sạch của nó. Việc trộn lẫn các gói framework liên kết và từ registry sẽ làm bản dựng thất bại.

### Đọc kết quả bản dựng {#read-the-build-result}

Một manifest được lưu giữ có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một kết quả gate và artifact đã ghi nhận. `release build` chỉ thoát với mã **0** khi mọi kiểm tra đã ghi nhận đều đạt và không có artifact nào lỗi, **1** khi có một kiểm tra hoặc artifact thất bại, và **2** khi thiếu kiểm tra hoặc có kiểm tra chưa hoàn tất (bao gồm `--skip-gates`, hết thời gian chờ và kiểm tra bị dừng). Lỗi được ưu tiên hơn các kiểm tra chưa hoàn tất. Các tín hiệu và ngoại lệ dựng xảy ra trước đó vẫn giữ mã thoát khác 0 thông thường của chúng.

Console đánh dấu bản dựng không thành công là thất bại, hiển thị lý do gate hoặc artifact cụ thể, đồng thời lưu giữ ID bản phát hành, manifest, nhật ký và từng kết quả riêng lẻ để chẩn đoán. Việc vượt qua các kiểm tra bản dựng không tự động cấp phép triển khai: quá trình xét duyệt đích đến, nguồn, runtime, vai trò và vòng đời vẫn chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì API của nhà cung cấp lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng, bản sao (mirror) và kho lưu trữ cục bộ đều dùng chung một giao ước. Kho lưu trữ của gói chính thức chỉ là giá trị mặc định do metadata của gói cung cấp, không phải yêu cầu bắt buộc của nền tảng.

Giữ các cấu hình mặc định của dự án bên cạnh các gate phát hành hiện có trong tệp `package.json` của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ dạng `refs/heads/...` yêu cầu commit chính xác phải thuộc nhánh đó; một giá trị đầy đủ dạng `refs/tags/...` yêu cầu commit phải khớp với thẻ đó. Việc bỏ qua trường này không ngầm định `main`. Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân theo một thứ tự duy nhất: ghi đè theo bản dựng, `omnitron.framework` đã commit, rồi đến metadata kho lưu trữ của gói framework đã khóa trong lockfile. Các gói cũ không có metadata kho lưu trữ sẽ dùng kho lưu trữ được khai báo của gói trình dựng. Quá trình phát triển liên kết sử dụng bản checkout liên kết của nó trừ khi có nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ sẽ gây lỗi thay vì âm thầm chọn một nguồn khác.

Một ghi đè có chủ đích cho từng bản dựng sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất kỳ ghi đè biến môi trường không rỗng nào đòi hỏi một phiên quản trị viên hiện hành và một mục tiêu kiểm toán bền vững trước khi bản dựng bắt đầu. Các script mã nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của controller. Nhật ký kiểm toán chỉ ghi tên biến môi trường, không bao giờ ghi giá trị của chúng. Một đối tượng môi trường rỗng không được coi là một ghi đè. Người vận hành vẫn có thể dựng các dự án đã đăng ký bằng các thiết lập nguồn đã commit và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập hiện có của người dùng hệ điều hành gọi lệnh; quy trình xác thực môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể xác thực cùng yêu cầu đó bằng hàm thuần `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả về giao ước `FrameworkSource` và từ chối các trường không xác định, các ref mơ hồ và thông tin xác thực; nó không tải mã nguồn hay cấp quyền dựng.

Hộp thoại dựng trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản dựng thông thường không cần thêm trường nào. CLI và Console báo cáo kho lưu trữ, ref và commit chính xác đã chọn trong tiến trình dựng. Các ghi đè được ghi nhận cùng yêu cầu dựng, và manifest kết quả lưu giữ kho lưu trữ đã phân giải, commit chính xác cùng bất kỳ ref bắt buộc nào. Console vô hiệu hóa các ghi đè nếu không có quyền truy cập quản trị viên hiện hành hoặc khi một controller cũ hơn không báo cáo hỗ trợ; những controller đó giữ nguyên hành vi chọn nguồn trước đây của chúng.
Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Việc tải xuống từ registry sử dụng chính cấu hình, cơ chế xác thực và HTTP client của pnpm. Workspace sạch được chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng. Các registry theo scope, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như quá trình cài đặt đóng băng (frozen install). Quá trình xác minh tải xuống không bao giờ thực thi các hook vòng đời gói hoặc `.pnpmfile`. Các byte nén gốc phải khớp với giá trị SHA-512 đã commit trước khi nội dung của chúng có thể xác lập danh tính gói.

Chạy controller trong một môi trường thông thường không có các chuyển hướng kho lưu trữ/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn từ chối các ghi đè này vì chúng có thể làm thay đổi kho lưu trữ được kiểm tra. Trình thực thi bản phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ đòi hỏi phải xóa bỏ một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường không đầy đủ không được coi là môi trường tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Xây dựng từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký sẽ cung cấp commit được chọn của nó; không cần dịch vụ lưu trữ dự án có thể truy cập mạng để clone các đầu vào cục bộ đó. Hãy chỉ định tường minh một kho lưu trữ SDK cục bộ khi commit của nó chỉ có trên máy dựng:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình dựng vẫn tạo các bản clone sạch, thực hiện cài đặt đóng băng và các gate đã khai báo, đồng thời xác minh nội dung tệp lưu trữ. Cần có các phụ thuộc đã chuẩn bị sẵn hoặc một registry có thể truy cập; việc chọn Git cục bộ không làm các gói bị thiếu trở nên sẵn có. Đối với một bản dựng hoàn toàn ngoại tuyến, hãy chuẩn bị trước các phụ thuộc đó và mọi dữ liệu mẫu cho gate.

Việc công bố mã nguồn là một quan sát riêng biệt tại thời điểm dựng. Một kho lưu trữ cục bộ có thể là đầu vào bản dựng hợp lệ mà không cần phải được đẩy lên từ xa. Lỗi mạng hoặc dữ liệu phả hệ không khả dụng có trạng thái **unverified** (chưa xác minh), chứ không phải bằng chứng cho thấy một commit chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để xác nhận việc công bố. Chính sách `release.requireOnRemote` của stack quyết định liệu việc xác nhận công bố từ xa có bắt buộc cho quá trình triển khai hay không. Khi bỏ qua hoặc đặt là `false`, việc công bố không phải là điều kiện tiên quyết; bản phát hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, kể cả đối với các producer được nhập vào. Các ghi đè nguồn không bỏ qua các gate, bước kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ biểu thị nơi một ứng dụng đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, các phụ thuộc và các gate đã khai báo đều phải sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` xác định nguồn framework và số lượng gói. Dùng `--json` trên CLI để kiểm tra các phiên bản npm và giá trị băm toàn vẹn đã ghi nhận. Trên một stack từ xa, một bản phát hành từ registry đòi hỏi một execution owner đã xác minh và mục tiêu Node tương thích. SDK ứng dụng của nó vẫn là đồ thị đóng gói chính xác do producer xác định; nó không bắt buộc phải dùng chung commit SDK của owner. Chỉ riêng việc nâng cấp backend có thể để lại một owner cũ hơn tiếp tục phụ trách các ứng dụng.

Quá trình xét duyệt bản phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH đã đăng ký, cơ chế xác minh host và điểm cuối Netron riêng tư giống như quá trình cài đặt. Nó không suy diễn khả năng tương thích từ phiên bản daemon công khai hay yêu cầu ứng dụng phải dùng SDK của controller. Đầu dò managed-owner từ xa hiện tại hỗ trợ các bản cài đặt systemd trên Linux; bản cài đặt cục bộ xác minh owner thường trú và tệp thực thi native trên máy chủ cục bộ. Việc thay đổi owner hoặc quyền cấp phép của controller sẽ làm mất hiệu lực bằng chứng. Một owner không khả dụng, mục tiêu chưa hoàn chỉnh hoặc daemon bị ghép cặp sẽ dẫn đến từ chối trước bất kỳ quá trình di chuyển hay khởi động lại ứng dụng nào. Hãy khắc phục điều kiện đã nêu và lặp lại kiểm tra bản phát hành; việc thay đổi dấu dựng không xác lập khả năng tương thích.

Ghim `--project-commit` để tái tạo một bản dựng. Đối với các nguồn liên kết, `--omni-commit` chọn một bản sửa đổi. Đối với các gói registry, tùy chọn này kiểm tra commit chính xác đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tĩnh cho môi trường gateway của stack đó. Quá trình triển khai giữ lại các thư mục dựng đang được mount bởi các gateway đang chạy và đã dừng, bao gồm cả các gateway cũ mount trực tiếp vào một bản dựng. Việc thiếu liên kết `current-<project>-<stack>` không làm trỏ nhầm sang bản dựng khác: điểm mount gốc vẫn được bảo vệ khỏi việc dọn dẹp theo chính sách lưu giữ. Các thẻ trình duyệt đang mở vẫn giữ quyền truy cập vào các tài nguyên được băm theo nội dung của chúng khi một bản dựng mới hơn được phát hành.

`--keep-source` giữ lại các bản clone dựng sau khi thành công. `--skip-gates` ghi nhận các gate là chưa chạy; nó không tạo ra một bản phát hành đã xác minh phù hợp cho một stack yêu cầu các gate đó.

Để chạy các kiểm tra hiện có của workspace dưới dạng các gate phát hành, hãy khai báo tên script của chúng trong tệp `package.json` của workspace. Ví dụ, đặt `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` khi cả hai script đều tồn tại. Mỗi script chạy tuần tự qua `pnpm run` với giới hạn thời gian cho từng gate (`1..1440` phút nguyên; các gate không được liệt kê mặc định là `120` phút và mỗi `GateOutcome` ghi nhận `timeoutMs`). Tên gate không xác định hoặc thời gian chờ nằm ngoài phạm vi sẽ làm cả bước xem trước lẫn bản dựng thất bại, và trình dựng sẽ xác minh lại chính sách gate được ghim trong Git cùng nội dung script trước mỗi gate. Một script bị lỗi hoặc bị ngắt sẽ khiến mọi gate phía sau bị đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace. Một dự án cung cấp đồng thời cả danh sách này (hoặc `gateTimeoutMinutes`) và `scripts/gates.mjs` sẽ không vượt qua bước xác thực.

Đọc kết quả các gate và danh sách artifact trước khi triển khai. Manifest mô tả những gì đã được dựng; nhật ký kiểm toán của daemon mô tả bản phát hành mà một stack đã tiếp nhận.

## Hiểu rõ những gì đã dựng và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là một bản dựng đã lưu trữ có thể được triển khai lên nhiều stack; việc dựng hoặc tải xuống nó không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt những quan sát này:

| Bằng chứng | Điều nó xác lập |
| --- | --- |
| Manifest của release | Các commit mã nguồn, cổng dựng và các artifact đã đóng gói |
| Danh mục stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi kiểm toán `stack.start` mới nhất cho stack đó |
| Chứng thực | Những gì các probe đã đo lường, trên stack nào và vào thời điểm nào |
| Ảnh chụp công bố Git | Kết quả công bố mã nguồn được ghi nhận tại thời điểm dựng; các bản dựng mới truy vấn origin đã khai báo |

Trong Console, chọn dự án và mở **Releases**. **Deployment state** liệt kê các stack của dự án, vị trí đặt, số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trên trang chi tiết của release và stack. Các liên kết stack và release kết nối các chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đó không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận khi tải trung bình 5 phút của máy chủ dựng vượt quá số lõi CPU của nó tại thời điểm các bước kiểm tra hoàn tất; kết quả cổng kiểm tra vẫn được giữ tách biệt.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình nhưng chỉ có stack từ xa đang chạy. Một release lịch sử nằm cạnh `test` không chứng minh rằng các tiến trình đó vẫn sử dụng bản dựng đó sau các lần cập nhật sau này. Các owner đã được cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh: ID release, SHA-256 của manifest gốc, SHA-256 của artifact, ID khởi chạy và thời gian xác minh sẽ đi kèm với từng quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy được quan sát thấy đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và các release trộn lẫn vẫn được hiển thị rõ ràng. Biên nhận xác định artifact đã được chấp nhận khi khởi chạy; nó không liên tục kiểm tra mã nguồn đã được nạp sẵn vào bộ nhớ. Không bao giờ suy luận danh tính khởi chạy từ bản ghi kiểm toán gần nhất, tên thư mục hoặc dấu vết bộ nhớ đệm dựng. Một node không thể kết nối hoặc yêu cầu lấy danh mục thất bại vẫn mang trạng thái không xác định, chứ không phải đã dừng hay trống rỗng. Biên nhận khởi chạy tin cậy vào node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là các chứng thực từ xa có chữ ký nhằm chống lại máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng OS.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận của nó. Trình đọc dùng chung yêu cầu hai giá trị này phải khớp nhau khi owner cung cấp một generation. Điều này áp dụng cho các thread worker, process pool và các ứng dụng chỉ có worker mà không có một PID chính duy nhất; `pid: null` không có nghĩa là một ứng dụng như vậy đã dừng. Việc thay thế một tiến trình con sẽ làm mất hiệu lực biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, việc thay thế tự động sẽ lặp lại bước xác minh tệp thực thi gốc và môi trường loader trước khi sinh tiến trình mới. Khi danh sách thành viên đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận chính xác các tiến trình con của supervisor và các worker trong pool đang hoạt động được quan sát thấy xuyên suốt lần kiểm tra đó. Một tệp bị thay đổi, kiểm tra chấp nhận thất bại, worker bị thiếu hoặc việc dừng đồng thời sẽ giữ nguyên lý do ở trạng thái **unreported** một cách rõ ràng. Do đó, việc tái tạo worker thông thường có thể lấy lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một đợt thay đổi kích thước mới hoàn tất một phần có thể xác nhận các thành viên thực tế; tính sẵn sàng và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bằng một PID dương. Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ cập nhật backend thôi không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi bản sao vật lý mang generation và biên nhận riêng; một hàng tổng hợp không bao giờ thay thế cho một bản sao không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để phân giải báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm release hiện tại chưa được báo cáo hoặc lịch sử/danh mục không khả dụng; `1` có nghĩa là lỗi lệnh. JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. JSON của `list` và `show` cũ hơn vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Inspect installed files** trên hàng Deployment state của stack, hoặc `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem; nó không bao giờ chạy trong quá trình thăm dò trạng thái và không bao giờ khởi động lại ứng dụng. Node ràng buộc lượt đọc của nó với các quan sát mới từ owner về tiến trình, thời điểm bắt đầu và điểm vào, sau đó băm các tệp lưu trữ được giữ lại và tệp bootstrap hiện tại. Controller đối chiếu SHA-256 **và số byte** của tệp lưu trữ với mọi manifest khớp của dự án.

Kết quả tách biệt một release nền được giữ lại khỏi các sửa đổi đã cài đặt. Một bootstrap bị thay đổi hoặc bản dựng framework được báo cáo khác đi sẽ là **modified**. Các artifact được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên vẫn hiển thị ở trạng thái mơ hồ. Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các tệp lưu trữ bị thiếu, backend node không được hỗ trợ, dấu bản dựng không khả dụng, lỗi catalog và các thay đổi xảy ra trong khi kiểm tra vẫn được báo cáo rõ ràng, thay vì trở thành một kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng mà không làm thay đổi `runningRelease`; các sửa đổi, sự mơ hồ hoặc lượt kiểm tra chưa hoàn chỉnh cũng trả về mã thoát `2`.

Việc kiểm tra bị giới hạn: mỗi node một lần quét, tối đa 32 handle ứng dụng, tám tệp lưu trữ cho mỗi bản cài đặt, 512 MiB cho mỗi tệp lưu trữ và 2 GiB dữ liệu tệp lưu trữ đầu vào cho mỗi node. Các tiến trình con xử lý tệp lưu trữ có thời hạn 10 giây và đầu ra bị giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo bất kỳ node nào bị loại trừ do ngân sách thời gian. Các bản cài đặt lớn hơn hoặc nguồn bị thiếu đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không chấp nhận bất kỳ đường dẫn tệp, biến môi trường hoặc nội dung tệp lưu trữ nào từ phía người xem.

Nhãn **History: test** trung lập có nghĩa là một lần triển khai đã được ghi nhận. **Git: publication recorded** có nghĩa là manifest đã ghi nhận một kết quả công bố mã nguồn tích cực. **Git: unpublished source** có nghĩa là nó đã ghi nhận một kết quả tiêu cực, bao gồm cả nguồn được chỉ định rõ là cục bộ. **Git: unverified** có nghĩa là trình dựng không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng mã nguồn, chứ không phải việc thực thi trên localhost, trạng thái tải lên kho artifact hay khả năng truy cập hiện tại của máy chủ Git.

Các bản dựng mới truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các ref từ xa được lưu trong bộ nhớ đệm không thể xác lập việc công bố. Các manifest cũ hơn giữ nguyên quan sát theo dõi từ xa yếu hơn do trình dựng của chúng thực hiện; việc nâng cấp Console không làm tăng độ tin cậy hay viết lại các biên nhận đó. Hãy dựng lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để một bản nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hoặc thao tác khôi phục.

Các cấu hình đã nhập vẫn giữ nguyên namespace runtime của chúng. Trạng thái triển khai nối namespace đó với dự án/stack chuẩn tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn giữ trạng thái không chắc chắn rõ ràng; không cần đăng ký thêm dự án nào.

Điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và kiểm toán hiện có mà không cấp phát, khởi chạy, dừng hay triển khai bất cứ gì.

## Danh tính phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, chạy `omnitron sdk init` để cài đặt hoặc nâng cấp hook pnpm được quản lý. Các ghi đè tương đối dạng `file:` và `link:` phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các phụ thuộc bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các tệp lưu trữ đã commit.

Gói cục bộ mang theo các gói workspace và các ghi đè tệp lưu trữ `file:` cục bộ. Nó yêu cầu pnpm cung cấp các ghi đè hiệu lực, xác thực tên gói của từng tệp lưu trữ, và ghi lại phiên bản cùng SHA-256 của nó vào `BUNDLE.json`. Đích đến sẽ cài đặt chính xác các byte đó. Một tệp lưu trữ bị thiếu hoặc nằm ngoài workspace nguồn của nó sẽ làm bản dựng thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại lần nữa trước khi hoàn tất gói; việc thay đổi một tệp lưu trữ trong lúc đóng gói sẽ làm bản dựng thất bại. Nội dung tệp lưu trữ, cấu hình phân giải và lockfile cũng tham gia vào bộ nhớ đệm dựng ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn sử dụng cùng một ghi đè như các bên tiêu thụ bắc cầu. Các ghi đè phiên bản trên registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trên máy đích; cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ ghi đè tệp lưu trữ cục bộ, và xác minh một lượt cài đặt sạch trước khi triển khai.

### Xác minh một phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy so sánh từng phiên bản chính xác với SHA-512 đã lưu của bên xuất bản. Một lượt tải lên đã được chấp nhận, một thẻ phân phối và một tarball có thể tải xuống có thể hiển thị vào các thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một bộ nhớ đệm mới để sử dụng cùng chỉ mục với một lượt cài đặt. Nếu lượt đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận gốc và thử lại lượt đọc khi chỉ mục của registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh SHA-512 của các byte đã tải xuống với cả giá trị toàn vẹn trên registry và biên nhận chuẩn bị (Omnitron 0.4.47 ghim Xec `0.13.11` và Kysera `0.10.8`). Khi toàn bộ lô đều khớp, hãy cập nhật các manifest và lockfile cùng lúc. Giữ mọi ngoại lệ về độ tuổi phát hành tối thiểu ở phạm vi một phiên bản gói chính xác đã được xác minh. Chạy hai bản dựng từ các bản checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và đích nhắm. So sánh runtime, các tệp lưu trữ ứng dụng và tài nguyên tĩnh, sau đó kiểm thử khả năng chấp nhận của các tệp lưu trữ kết quả trên runtime đích. Các bản đăng ký release đang hoạt động tiếp tục tham chiếu đến các digest gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ xa sẽ gán một ID thao tác cho quá trình cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung một máy chủ và một tên ứng dụng sẽ có các quan sát riêng biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được giữ trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó phía sau một tùy chọn điều khiển tường minh. Sử dụng **Audit** cho các lần khởi chạy đã được ghi nhận và **Releases** cho bằng chứng về việc một tiến trình đã nạp artifact nào.

## Xác thực các bản checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng phát triển có thể dùng chung một bản checkout Omnitron anh em. Trình dựng release tái tạo lại bố cục tương đối đó bằng các bản clone sạch của các commit đã được ghim. Công cụ ứng dụng có thể sử dụng cùng quy trình xác thực này thông qua điểm vào chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối nhiều gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra khỏi thư mục dựng cô lập. Công cụ cũng phải kiểm tra rằng các liên kết đã cài đặt và manifest của gói đều tồn tại. Các phụ thuộc đã xuất bản không cần bố cục checkout anh em. Không thay thế bước xác thực này bằng một số lượng liên kết được phép: việc thêm một mô-đun framework không làm thay đổi việc một bố cục có thể tái tạo lại được hay không.

Khi xác minh một lockfile tiền nhiệm đã được vá trong quá trình chuyển đổi scoped registry đầu tiên, `@omnitron-dev/omnitron/source-layout` cũng xuất ra `previousPrismLayout(lockfile, selector, digest)` (yêu cầu một bộ chọn chính xác dạng `'@omnitron-dev/prism@<semver>'` và chuỗi băm SHA-256 gồm 64 ký tự hex khớp với `patchedDependencies` của lockfile và `patch_hash` của mọi bản chụp Prism). `readReleaseGraph` và `readFrameworkLayout` tiếp tục từ chối mọi bản vá `@omnitron-dev/*` cục bộ trên các release ứng viên.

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

Một attestation ghi lại những gì các probe đo được về một bản phát hành trên một stack có tên xác định.
Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` đưa các probe riêng của bản phát hành lên node của stack và chạy chúng
dưới deployment lease của nó. Dự án tự cung cấp phần triển khai probe của mình.
Daemon ghi lại các kết quả và nguồn gốc (provenance) của mã nguồn probe.

Để gửi một kết quả đã thu thập sẵn thay thế:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ dùng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới (freshness)
của attestation dựa trên lịch sử triển khai. Một probe thất bại đã được ghi nhận vẫn giữ nguyên là
thất bại; việc lưu kết quả không biến nó thành một gate đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực (credential) của nó
trong vault. Các lệnh truyền tải sử dụng artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Thao tác pull kiểm tra bản phát hành nhận được trước khi đưa vào sử dụng cục bộ.
`--root <dir>` thay đổi thư mục gốc phát hành cục bộ. `push --repair` ghi lại các object
khi store bị phát hiện hư hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên build node {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy dùng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với địa chỉ loopback, hãy cấu hình builder trên host lưu trữ với endpoint cục bộ của nó. Trên các builder khác, hãy thêm một SSH route tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các build job và Console đều dùng chung cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền local forwarding tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn key của tài khoản đó chỉ tới đích này. Tắt các phiên shell, agent forwarding, PTY và remote forwarding. Một private key được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật route, hãy xác minh fingerprint của máy chủ SSH thông qua quá trình đăng ký node hoặc một kênh tin cậy khác. S3 key kiểm soát quyền truy cập độc lập. Giới hạn quyền cho writer chỉ trên các object thuộc dự án của nó và chỉ cấp cho reader quyền truy cập cần thiết để lấy các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã cấu hình. Bước kiểm tra này đọc thông tin cấu hình. Hãy xác nhận khả năng phân phối thực tế bằng cách xuất bản một bản phát hành đã kiểm tra (checked release), pull nó trên một host khác và so sánh mã SHA-256 của index. Một SSH route bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra lại S3 index. Các loopback endpoint trên những máy khác nhau trỏ tới các dịch vụ riêng biệt trừ khi route đã được cấu hình. Hãy nâng cấp tất cả các client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi index định dạng 2 (format 2) vào một bucket dùng chung.

Đối với store dùng chung, hãy cấp các writer credential độc lập cho prefix của từng dự án và cấp read-only credential cho các consumer của dự án đó. Cấp cho writer quyền conditional PUT và GET trên các object thuộc dự án của mình. Giữ danh tính quản trị trên host lưu trữ. Xác thực quyền truy cập bằng một bản phát hành thử nghiệm (synthetic release) trước khi gán profile làm việc chính thức. Một reader phải không thể ghi, một builder phải không thể ghi vào prefix của dự án khác, và một yêu cầu GET ẩn danh tới một index đã biết phải thất bại. So sánh digest thực tế của index và các byte của tệp lưu trữ sau khi pull trên từng host tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng cho forwarding có thể cấu hình `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt Unix-socket forwarding, reverse forwarding, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một key riêng cho mỗi node và đảm bảo tài khoản có quyền đọc các public key được ủy quyền. Xác nhận chính sách hiệu lực bằng `sshd -T -C` và kiểm thử cả đích được phép lẫn đích bị từ chối. Lưu giữ SSH credential và S3 credential trong vault của từng node tương ứng.

Hãy kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích của nó với conditional write. Image MinIO Community được lưu trữ (archived) từ tháng 9 năm 2025 chấp nhận các lượt ghi giả mạo unsigned-trailer trong các điều kiện được mô tả trong khuyến cáo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không thay thế việc xác minh chữ ký yêu cầu. [Khuyến cáo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Lưu giữ các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Nếu không có `--yes`, lệnh prune chỉ báo cáo những gì sẽ bị xóa. Qua RPC (`OmnitronRelease.prune`)
và trong Console **Releases → Prune**, thao tác xóa yêu cầu `review` digest gồm 64 ký tự hex
do bước xem trước trả về (tùy chọn cũ `apply: true` bị từ chối) và hỗ trợ
phạm vi theo từng dự án. Khi áp dụng prune, hệ thống bảo vệ các bản phát hành được ghi trong các bản ghi
triển khai mới nhất và các lựa chọn stack đang hoạt động (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng worker
hoặc consumer). Nếu lịch sử đó không khả dụng
hoặc một bản phát hành được ghi nhận không có danh tính, lệnh prune thông thường có áp dụng thay đổi sẽ từ chối chạy. Cơ chế bảo vệ này
không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact khôi phục
và điều tra các lượt triển khai ngoài luồng (out-of-band) trước khi xóa.

Việc giữ lại artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó
vẫn phải tương thích với schema hiện tại. Xem
[Sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và các công cụ tài khoản thuộc về repository của ứng dụng.
Omnitron cung cấp tầng truyền tải tới node, điều phối triển khai và
địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Namespace
được lấy từ tên dự án đã đăng ký, viết hoa toàn bộ và thay thế dấu câu
bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án
có tên `sample` sẽ nhận `SAMPLE_PG_CONTAINER`, ngay cả khi các container
của nó dùng một tiền tố tùy chỉnh.

Hợp đồng (contract) này cho phép một ứng dụng riêng tư đóng vai trò môi trường kiểm thử tích hợp
mà không đưa danh tính của nó vào framework.

Các công cụ TypeScript phía operator có thể import `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và
`StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`.
Đây là entry point dành cho server/CLI: không đưa nó vào các bundle trình duyệt và hãy để
daemon giữ thông tin xác thực truyền tải trong vault của nó. CLI thông thường và các Pipeline của Console
vẫn là giao diện chính để chạy và theo dõi các lượt triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi stage một bản build. Để biết liệu nó
có đồng thời kích hoạt ứng dụng dự định hay không, hãy kiểm tra riêng target đã lưu và
biên nhận thực thi (execution receipt). Các helper trong
`@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi sau.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải route dự định không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện duy nhất không có retry hoặc dependency. Target ràng buộc dự án, stack, node ID, operator commit, revision và artifact digest. Node phải khớp với bước này. |
| Đây có phải yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID của run và Pipeline, definition revision kỳ vọng, target và review digest tùy chọn. Một run có tham số hóa (parameterized run) không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu cả run và bước Xec duy nhất phải thành công, mã thoát bằng 0 và dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của scoped discovery.
Nó loại bỏ các hàng không liên quan từ những controller cũ vốn bỏ qua phạm vi (scope).
Một route đã lưu không cấp bất kỳ thẩm quyền nào. Để kiểm tra trạng thái tiến trình hiện tại, hãy xem
[bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim (pinned) |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí stack, trạng thái tiến trình và lịch sử triển khai tách biệt |
| `omnitron release show <id>` | Kiểm tra các commit, gate và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên artifact store đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Dùng `--help` với bất kỳ lệnh nào để xem đầy đủ các tùy chọn.

## Chuẩn bị mà không làm ảnh hưởng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng được định danh theo phiên bản package
và artifact digest. Việc cài đặt lại một phiên bản package không xóa
thư mục đang chạy hiện tại. Một lần truyền tải thất bại, xác thực tệp lưu trữ thất bại hoặc kiểm tra target thất bại
sẽ giữ nguyên các tệp ứng dụng hiện có. Các checked release không bao giờ cài đặt
package ngay khi vừa tải tới. Đường dẫn bundle phát triển kế thừa (legacy development bundle) tường minh có các bước cài đặt và kiểm tra engine riêng; nó không phải là phương án dự phòng cho một checked release bị từ chối.

Biên nhận cài đặt ghi lại application SDK và payload không đổi,
danh tính producer và consumer, execution target chính xác và liên kết owner vật lý.
Việc tái sử dụng biên nhận của một owner khác bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Bước chuẩn bị không thực thi (evaluate) module ứng dụng. Một bản cài đặt
phải vượt qua bước kiểm tra biên nhận trước khi tiến hành bootstrap introspection hoặc chạy script;
một biên nhận bị thiếu hoặc bị sửa đổi không thể âm thầm biến nó thành một ứng dụng phát triển (development app).

Đối với mỗi node, tất cả các artifact được chọn phải được cài đặt và migrate thành công trước khi xuất bản các boot definition mới. Nếu một quá trình chuẩn bị thất bại, không có ứng viên nào trên node đó được kích hoạt. Các bước migration thành công trước đó có thể đã commit xong: đây không phải là một transaction xuyên suốt nhiều cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình xuất bản giữ nguyên định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật đường dẫn bản phát hành của hợp đồng nâng cấp host (host-upgrade contract) tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp boot riêng tư thông qua thao tác thay thế tệp nguyên tử (atomic file replacement). Một snapshot đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi xuất bản hoặc đăng ký thất bại. Một quá trình xuất bản nhiều tệp có thể bị gián đoạn; bước preflight của host-upgrade sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được rollback; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Build trước checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở revision A trong khi nhánh
đã xuất bản của nó đã sẵn sàng cho revision B. Đối với một thao tác `xec update stack-auto`,
hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một
chính sách riêng tư tách biệt. Nó nhận chính xác ba trường sau.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đang checkout, local branch ref của nó và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác kế thừa từ A. Local remote-tracking ref và nhánh được remote quảng bá phải cùng trỏ tới B. |
| `remoteSha256` | Chuỗi SHA-256 viết thường của fetch URL đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có duy nhất một fetch URL và một push URL giống hệt nhau. |

Bên phát hành (issuer) build một snapshot sạch từ tracking ref đã xác minh, giữ nguyên
bản checkout đã đăng ký và các dependency của nó tại chỗ. Mọi thay đổi đối với một trong hai
revision hoặc remote trước khi điều phối (dispatch) sẽ chặn bản cập nhật. Hãy giữ nguyên cùng
chính sách đó cho việc rà soát, chuẩn bị, kích hoạt và đối soát sau khi mất
phản hồi. Một thay đổi nhánh về sau không thể cho bạn biết liệu một thao tác đã được điều phối
có thực sự chạy hay chưa. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh
cục bộ. Đối với quá trình chuyển giao backend (backend handoff), hãy xác minh riêng mọi
[biên nhận mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử chọn lọc, bản dựng issuer và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử chọn lọc:** xem trước các cổng kiểm thử mà một bản dựng
  sẽ chạy tại một bản sửa đổi đã ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (truyền `--test-scope <digest>` được trả về sẽ gắn bản dựng với chính xác
  lựa chọn đó; lưu ý rằng các bản clone nông không có lịch sử `--test-base` không thể chứng minh
  tập hợp bị ảnh hưởng). Các dự án triển khai cổng chọn lọc cung cấp
  `scripts/gates.mjs --only=...`. Các stack nhập artifact từ producer cũng có thể
  bắt buộc `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Bản dựng issuer và gói registry ngoại tuyến:** ủy quyền việc dựng bản phát hành cho
  một node issuer đã ghi danh bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch dựng với `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản dựng issuer Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp một bản sao
  ngoại tuyến đã xác minh qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` gốc:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản dựng web tĩnh và `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact gốc.
- **Áp dụng SDK được vendor và chuẩn bị khôi phục:** vendor một bản sửa đổi Omnitron sạch
  bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng nó qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một stack tiêu thụ sang bản phát hành registry SDK mới, hãy chuẩn bị
  snapshot khôi phục của nó bằng
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  sau đó kiểm tra token đã chuẩn bị thu được bằng
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` và `--check` loại trừ lẫn nhau, và `--previous` yêu cầu
  `--registry-artifacts`).

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn `ChunkLoadError` khi người dùng giữ các tab đang mở qua các đợt triển khai
frontend, hãy giữ lại các tài nguyên đã băm trước đó trong nhóm tài nguyên bất biến của máy chủ tại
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

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256 của
toàn bộ thư mục. Quá trình xuất bản từ chối các xung đột URL có byte khác nhau,
ghi lại một manifest đang chờ bền vững để phục hồi sau sự cố, và trả về các phản hồi `404`
thực sự kèm `Cache-Control: no-store` cho các tài nguyên vắng mặt (không bao giờ trả về
SPA HTML dự phòng). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward`
(theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)`, `publishLocalAssets` và
`verifyLocalAssets` (`LocalAssetProof`) từ
`@omnitron-dev/omnitron/operations`.

### Chuẩn bị gateway trong khi trang cũ phục vụ lưu lượng {#prepare-gateway}

Đối với direct gateway, hãy yêu cầu chuẩn bị trong lần phân phối Files **đầu tiên**.
Từ một checkout controller đã dựng với chính sách ứng dụng đã được rà soát, hãy dừng
ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động.
Một bản chuẩn bị hiện có giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt,
chuyển đổi `preserve` kiểm tra hạ tầng đang chạy cũng như các cây nguồn và
cây đích đã được rà soát. Một lần quay lại cũng kiểm tra thế hệ đã chọn.

Nếu bản phát hành thay đổi một module OpenResty hiện có, cả hai bên đều phải hỗ trợ
`--stage-gateway-lua`. Hãy đưa nó vào cùng với `--stage-direct-gateway` trong lần
chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với chế độ `0644`
được phép thay đổi trong cây đã gắn kết. Thư mục phải tiếp tục được gắn kết ở chế độ chỉ đọc
trong cùng container gateway.

Trong suốt lần dừng được giữ lại, bên nhận xác minh các byte đã gắn kết, kiểm tra
cấu hình và cho phép một lần tải lại sau khi xác thực. Nó phải quan sát thấy các worker
thay thế ổn định dưới cùng một tiến trình chủ. Cơ chế rào chắn bảo trì gateway sử dụng
Redis Lua compare-and-set trên các khóa deploy và notice, và cả nâng cấp máy chủ lẫn
triển khai ứng dụng đều xác minh `/` và `/api/main/health` (yêu cầu JSON
`status: "online"` và từ chối SPA HTML dự phòng) dưới cùng một thế hệ gateway
và probe token. Việc điều phối triển khai ứng dụng sử dụng
`OmnitronProject.dispatchReviewedRelease` (gắn bộ đếm lần thử dùng một lần trên controller
để một lần điều phối bị gián đoạn có thể tiếp tục lại một lần một cách an toàn, yêu cầu 3 lần
quan sát khỏe mạnh mới cách nhau ít nhất 5 giây và xác minh `builder.sdk` cùng các handle
của worker pool); các bản triển khai Linux không cần giám sát cũng có thể được thực hiện thông qua
`pnpm exec xec update deploy <policy>`. Nếu thiếu phản hồi hoặc các worker bị
lệch, hãy giữ cả hai bản dựng, bản ghi dừng và nhật ký của bên nhận. Đối soát
thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu một lần tải lên direct gateway bị từ chối trước khi xuất bản, CLI nhận sẽ thoát
với mã `GATEWAY_UPLOAD_REFUSED` và giữ nguyên nhật ký bên nhận mà không sửa đổi
bộ chọn đang chạy hoặc các ứng dụng đang hoạt động. Cả controller và CLI nhận
đều có thể rà soát một lần thử lại chỉ dành cho phần tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi rà soát và thử lại; Xec
khôi phục các đầu vào chuẩn bị ban đầu từ nhật ký chuẩn bị. Quá trình rà soát xác minh
yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang
chạy và bằng chứng từ chối (giao thức 1 kiểm tra gói tải lên bị từ chối duy nhất còn nguyên vẹn
khớp kích thước archive và SHA-256; giao thức 2 xác minh dấu niêm phong từ chối
có kiểu dữ liệu rõ ràng). Việc thử lại chỉ chuẩn bị cây tĩnh mà không cài đặt lại ứng dụng,
chuyển đổi bộ chọn hoặc tải lại gateway.

Đối với một stack trên cây làm việc cục bộ có các container được giữ lại, hãy xem
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để rà soát và
chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang gắn kết trực tiếp.
Sau khi khởi động nguội trên một stack cục bộ đang tắt không có trình giám sát hạ tầng hoạt động,
trước tiên hãy rà soát các container được giữ lại bằng
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này
đánh dấu `coldGateway: true` và yêu cầu một `--review <digest>` rõ ràng để ghi lại
`retainedGatewaySha256`), sau đó chạy
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Việc xác nhận gateway nguội giữ các ứng dụng ở trạng thái dừng (`savedStart: null`,
`launch: "separate-review-required"`) và không cấp phép khởi chạy, cập nhật SDK,
sao lưu hay di trú cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến.
Chọn một node ID hoặc `--local` và cung cấp `--request` với chủ sở hữu và
danh mục nguồn đã ghim. Biên nhận báo cáo các tệp được thêm mới và được tái sử dụng.
Điều này có thể giữ cho các chunk đã băm cũ khả dụng cho trình duyệt qua một lần chuyển đổi.

Giao thức triển khai sử dụng các lệnh ẩn phía bên nhận được chạy dưới tài khoản
dịch vụ đã ghi danh với các bộ mô tả archive `0600` riêng tư (`O_CREAT|O_EXCL|O_NOFOLLOW`,
giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi xuất bản:
`omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và
bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và
thư mục khóa riêng tư, `omnitron fleet receive-static` truyền trực tiếp và xác thực
archive qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối
ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp,
và `omnitron fleet gateway-operation` xử lý một lần xuất bản đã được phê duyệt. Hãy chạy
quy trình triển khai đã được rà soát thay vì gọi thủ công các worker này. Xem
[hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Đối với các quá trình di trú PostgreSQL bổ sung yêu cầu chuẩn bị một bản phát hành quay lại
tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình di trú CLI
registry lịch sử (`reviewRegistryCliRelease`) và phối hợp một chủ sở hữu dữ liệu PostgreSQL
đã ghi danh (`xec migrate-release`), hãy xem
[Các quá trình di trú PostgreSQL bổ sung đã được rà soát](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước một lần nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ tải từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ sẽ làm bước kiểm tra trước thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp Systemd bảo toàn ràng buộc runtime của unit đã ghi nhận. Các kiểm tra sức khỏe đặc thù của ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng một cấu hình runtime hoặc supervisor có phạm vi rõ ràng khi nâng cấp một máy chủ đang chạy các phần mềm khác.
