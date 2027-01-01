---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Xây dựng từ các commit dự án và runtime được ghim cố định, xác minh artifact, chứng thực trên một stack và duy trì đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc xây dựng (build) một artifact khỏi việc triển khai (deploy) nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để xây dựng các ứng dụng của nó. Quá trình xây dựng chạy trong các bản sao (clone) sạch và lưu trữ các gate, artifact cũng như manifest của mình.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cấp cho build runner một tài khoản đọc (reader) riêng. Xác minh các phiên bản được ghim đều khả dụng trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong pnpm catalog của bạn và registry lockfile tương ứng. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ cho repository sử dụng (consumer). Hãy commit hook đó cùng lockfile đã cập nhật của nó. Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace sử dụng:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này xây dựng các gói (package) đã chọn và xác minh việc phân giải vật lý của chúng trên các importer trong workspace. Một profile riêng tư nằm dưới `.omnitron/dev-sdk` cung cấp các bản ghi đè (override) cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Hãy giữ lệnh này chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ các bản build thành công, sau đó làm mới các ứng dụng đang trực tuyến bị ảnh hưởng có chính sách watch được bật trong stack cục bộ đã chỉ định. Một frontend Vite có thể phục vụ các module đã build của những gói được chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng profile. Tiếp tục bằng lệnh `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên, nhưng watcher là một tiến trình tiền cảnh (foreground): nó sẽ dừng khi lệnh đó kết thúc.

Việc thay đổi lựa chọn trước hết sẽ giữ lại bản cài đặt dependency hiện tại và các đầu ra build trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK trước đó mà không cần build lại hay phân giải lại dependency. Hãy đặt bộ nhớ đệm (cache) trên một ổ đĩa phát triển có đủ dung lượng cho số byte được báo cáo giữ lại. Một lần build lại một lần (one-shot) tường minh hoặc một lần khởi động đã được xem xét (reviewed start) cũng giữ lại một bản sao khôi phục khi lựa chọn đã đang hoạt động. Một lần trúng cache Turbo (Turbo cache hit) vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK nêu tên pha tiếp theo và cho biết thời lượng của pha vừa hoàn thành cùng với tổng thời gian đã trôi qua. Pha kiểm kê (inventory) đo lường các tệp đã chọn. Pha lưu giữ (retention) sao chép chúng và kiểm tra các bản sao. Pha xác minh (verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm các dependency và các đầu ra được tạo ra.

Các thao tác đọc tệp, kiểm tra đầu vào, băm biên nhận (receipt hashing), xác minh kho lưu trữ (archive verification) và sao chép độc lập chạy với mức độ đồng thời giới hạn (sao chép song song các cây anh em qua các làn dùng chung, băm trên worker-thread có thể hủy đối với các cây không tầm thường, và ngân sách file descriptor dùng chung trong quá trình xác minh archive của framework đã cài đặt). Các dòng tiến trình báo cáo số tệp thông thường đã hoàn thành, liên kết tượng trưng (symbolic link) và MiB logic tối đa một lần mỗi 2 giây trong quá trình `retain` và một lần tại `verify` (bao gồm các byte logic kể cả các ứng viên cache bị loại bỏ và các tệp được clone, không phải mức sử dụng đĩa vật lý). Bằng chứng ghi lại nội dung, quyền (mode) và các symbolic link theo thứ tự xác định. Nếu việc sao chép thất bại, tất cả các tiến trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lần ghi bị gián đoạn không thể xác định quyền sở hữu. Hãy dừng các tiến trình đang sử dụng mã nguồn trước khi khôi phục; hết thời gian chờ (timeout) không phải là bằng chứng cho thấy một tiến trình ghi cũ đã dừng.

Đối với một stack trong working-tree đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó đã giữ lại hạ tầng. Lấy một bản xem xét khởi động mới (fresh start review) trên trạng thái đã dừng đó, rồi truyền mã digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi động cho lần dừng đó. Các thế hệ (generation) ứng dụng được xác nhận đầu tiên sẽ thiết lập các biên nhận (receipt) SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR của riêng chúng (`watch: false`) được báo cáo riêng. Thêm `--no-watch` cho một lần khởi động đã được xem xét duy nhất.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh. Thêm `--explain` để chẩn đoán ngoại tuyến (offline) so sánh metadata registry cục bộ, revision/tree của bản checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (nhận diện các biên nhận macOS cũ hơn là `device-changed-without-uuid` — các biên nhận macOS mới gắn kết APFS volume UUID + inode để các lần gắn kết lại vẫn có thể xác minh được, và `verifyPreparedRegistryInputs` hỗ trợ di chuyển khỏi các biên nhận số thiết bị cũ hơn) mà không cần liên hệ với execution owner (`admission: "not-checked"`).
Thêm `--stack dev` để kiểm tra các biên nhận hiện có với các generation hiện tại của owner, bao gồm chuỗi các bản cập nhật runtime `local-sync` đã được chấp nhận được xác minh thông qua đường cơ sở `registrySdk` chỉ đọc được ghi lại trong quá trình chuẩn bị runtime cục bộ đã xem xét (giúp phân giải ranh giới `registeredPath` được liên kết tới `root` vật lý của nó và không bao giờ làm thay đổi các biên nhận cài đặt hoặc cấp quyền cho việc chọn/khôi phục SDK).
Để xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn ở `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không đổi mà không chạm tới các stack khác, hãy chạy
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(hoặc `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Khi kiểm tra các dự án cục bộ ngang hàng có ghim một phiên bản pnpm khác trong quá trình `sdk registry --prepare/--check/--review`, hãy đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp thực thi pnpm. Xem
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Sau khi dừng các ứng dụng đang sử dụng dev SDK, hãy chọn lệnh khớp với bản phân phối trong lockfile của dự án.

| Bản phân phối dự án | Trở về từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các gói npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với registry lockfile đã đóng băng. |
| Các archive SDK đã commit | `omnitron sdk vendored` | Các Git blob của archive, mã băm lockfile, các tệp gói đã cài đặt và các dependency bắc cầu (transitive) của framework khớp nhau. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` và source repository để tái lập (reproduction). Trình xây dựng (builder) sẽ kiểm tra các archive trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi bản phân phối bị gián đoạn.

## Xây dựng lại một artifact {#rebuilding-an-artifact}

Một bản build nhắm mục tiêu phân giải cùng các tên stack như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với độ ưu tiên cao hơn khi trùng tên. Việc chọn artifact, các chương trình migration cơ sở dữ liệu và tệp tĩnh gateway đều sử dụng bảng ánh xạ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình xây dựng sẽ clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất hướng lên tới thư mục gốc của repository. Thư mục của lockfile đó chịu trách nhiệm cài đặt dependency, build workspace và chạy các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` làm runtime dependency của mọi ứng dụng bootstrap. Trong quá trình đóng gói, trình xây dựng phân giải điểm vào công khai (public entry point) của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ không vượt qua được bước kiểm tra này trước khi tệp archive được ghi ra.

Xây dựng từ các commit dự án và framework sạch với các lockfile đã được check-in và trình quản lý gói được ghim cố định của chúng. Dấu thời gian (timestamp) build trong một gói framework sạch là thời điểm commit; bản ghi phát hành ghi lại thời điểm quá trình build thực sự chạy. Một bản xuất mã nguồn không có metadata Git có thể cung cấp `SOURCE_DATE_EPOCH` theo số giây Unix nguyên cho dấu thời gian build. CI so sánh mã SHA-256 của hai archive được biên dịch và đóng gói độc lập và xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm archive giống nhau xác định các byte được bàn giao. Tự bản thân chúng không xác định một tiến trình đang chạy, hay chứng minh rằng các native dependency được build cho macOS sẽ chạy được trên Linux. Hãy sử dụng biên nhận khởi chạy (launch receipt) và runtime của máy đích khi kiểm tra một stack.

### Chọn vùng lưu trữ build {#choose-build-storage}

Trình xây dựng gốc (native builder), danh mục phát hành (release catalog), việc kiểm tra artifact và dọn dẹp (pruning) đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy thiết lập biến này trong môi trường của cả controller và CLI để đặt các bản checkout mã nguồn, các dependency build đã cài đặt, nhật ký (log) và artifact lên một ổ đĩa chuyên dụng.

Hãy tạo các thư mục trên một ổ đĩa build đã được gắn kết (mount) trước. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn mount thay thế hoặc lùi về ổ đĩa hệ thống. Các đầu ra build tạm thời sử dụng một thư mục riêng tư duy nhất nằm dưới thư mục tạm gốc của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng tư đó; quá trình hoàn tất bình thường, thất bại và hủy bỏ đều sẽ xóa nó đi. Việc kết thúc đột ngột tiến trình build có thể để lại dữ liệu nháp (scratch data). Hãy giữ đường dẫn thư mục tạm gốc ngắn gọn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm thời.

Việc lựa chọn vùng lưu trữ thuộc về máy chủ (host). Các ghi đè biến môi trường theo từng bản build không thể thay đổi các đường dẫn này. Việc thay đổi thư mục không di chuyển một danh mục hiện có: hãy bảo toàn các artifact và bản đăng ký của nó, đồng thời điều phối mọi việc di dời với các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt thông thường đã được xem xét của nó.

### Thẩm định một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các phần phụ thuộc trong mỗi bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm được dự án ghim sẵn. Giữ nguyên cấu hình `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ thư mục `node_modules` của một bản checkout khác cũng sẽ tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng việc khớp lockfile không biến nó thành bản cài đặt của checkout hiện tại. Thay vào đó, hãy chia sẻ [kho lưu trữ định địa chỉ theo nội dung](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, hãy chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` khi cài đặt nếu kho lưu trữ đã chứa đầy đủ mọi gói cần thiết. Một gói bị thiếu được coi là điều kiện tiên quyết thất bại. Giữ nguyên lockfile, các bước kiểm tra tính toàn vẹn của tệp lưu trữ và các script build được cho phép. Việc chạy trực tiếp tệp thực thi kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh được rằng điểm đầu vào thông thường của trình quản lý gói đã vượt qua kiểm tra. Các phần phụ thuộc native phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện diện tại thời điểm chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự kiến và sử dụng trình tạo bản dựng (builder) hiện có. Nó sẽ tạo các bản clone mới, cài đặt từ lockfile đã đóng băng và ghi lại các cổng kiểm tra (gates) cùng các tạo phẩm đã khai báo. Đối với các tệp lưu trữ framework được nhúng sẵn (vendored), hãy cung cấp đầy đủ mã revision nguồn và một kho lưu trữ cục bộ chứa revision đó; builder sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước tạo/khai báo phụ trợ, với tính năng đọc bộ nhớ đệm Turbo bị vô hiệu hóa. Nó không thay thế bằng một danh sách tác vụ bộ phận. Kết quả phải khớp với mã SHA-512 của mọi tệp lưu trữ đã commit trước khi tiến hành cài đặt ứng dụng hoặc chạy các cổng kiểm tra. Một kho lưu trữ Git cục bộ là nguồn được hỗ trợ và không yêu cầu phải push lên remote.

Các bản dựng gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với một SDK cũ hơn, hãy giữ các công cụ dựng mà revision đó yêu cầu trên biến `PATH` của builder cô lập. Nếu các script build của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản dựng đã khai báo của gói trong cùng một image, với cùng `PATH` và chính sách mạng, trước khi thẩm định toàn bộ bản phát hành. Biên nhận của bản dựng đầy đủ sẽ định danh các tạo phẩm kết quả.

Một thư mục controller cô lập sẽ giữ cho các đăng ký thẩm định và dữ liệu đầu ra tách biệt khỏi sổ đăng ký của controller đang chạy. Tạo một thư mục mới cho lần thử này, giữ daemon của nó ở trạng thái dừng và sử dụng cùng một thư mục cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng bên trong một monorepo. Khai báo các cổng kiểm tra thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có (tệp này phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng cả hai cùng lúc. Tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ các tên `omnitron.release.gates` đã khai báo với thời hạn tính bằng số phút nguyên (`1..1440`, mặc định `120` phút, được ghi trong mỗi `GateOutcome.timeoutMs`). Builder xác minh tên cổng kiểm tra, thời gian chờ trong `package.json`, các đầu vào Git của `omnitronEsbuildRecovery` và nội dung script — cũng như sự hiện diện/kiểu của `scripts/gates.mjs` — đối chiếu với commit Git đã ghim sau khi cài đặt và trước **mọi** script cổng kiểm tra để các lifecycle hook không thể làm thay đổi chính sách cổng kiểm tra sau khi checkout. Nếu không có cả hai, manifest sẽ ghi nhận là `not-run`; chỉ riêng một tạo phẩm không phải là bằng chứng cho thấy các bài kiểm thử đã vượt qua. `OMNITRON_HOME` cô lập trạng thái của controller, chứ không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hoặc các dịch vụ bên ngoài. Hãy cấu hình riêng các thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra sẽ bảo toàn đồ thị phần phụ thuộc production được cài đặt từ lockfile đã đóng băng của nó. Cơ chế tái sử dụng bản dựng băm các quy tắc ghi đè pnpm hiệu lực, thứ tự của chúng và nội dung các tệp lưu trữ ghi đè cục bộ. Do đó, các tệp được định danh theo phiên bản, các bí danh, các bộ chọn theo gói cha và các phần phụ thuộc bị loại bỏ đều tham gia vào cùng một danh tính bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi các byte của tệp lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các tệp lưu trữ ghi đè cục bộ phải nằm bên trong workspace đã chọn và giữ nguyên các byte đã được xác minh của chúng.

Gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng ghi đè được hỗ trợ của nó hẹp hơn. Cụ thể, cú pháp `parent>child` của pnpm nhắm mục tiêu vào một phần phụ thuộc con trực tiếp, trong khi ghi đè lồng nhau của npm cũng ảnh hưởng đến các phần phụ thuộc sâu hơn. Omnitron từ chối thực hiện chuyển đổi không được hỗ trợ thay vì nới rộng phạm vi ảnh hưởng của nó. Các tệp lưu trữ cục bộ định danh theo phiên bản cũng yêu cầu quy trình phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Lệnh này đóng gói đồ thị đã cài đặt và xác minh cho mục tiêu được chọn. Nó không nới lỏng các bước kiểm tra mã nguồn, lockfile, tệp lưu trữ hay kiểm tra tiếp nhận khi chạy thực tế. Xem thêm tài liệu gốc về [ngữ nghĩa ghi đè của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa ghi đè của gói npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy sử dụng trình trợ giúp thông tin xác thực Git hoặc SSH agent để xác thực. Các bản dựng phát hành sẽ từ chối các URL từ xa chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc đoạn phân mảnh trước khi clone hoặc ghi lại các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest không an toàn hoặc sai định dạng hiện có sẽ được báo cáo là **manifest không hợp lệ**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn tất. Danh mục sẽ giữ lại siêu dữ liệu thô của nó, bao gồm cả các manifest của trình tạo được nhúng bên trong. Quá trình tiếp nhận kiểm tra các danh tính tương tự mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục một manifest gốc đã được xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực mã digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng của controller từ CLI hoặc mục **Phát hành → Tạo bản dựng** trong Console. Cả hai đều gửi yêu cầu tới cùng một dịch vụ Netron. ID công việc trả về định danh tác vụ trên mọi client. Khi đóng client, công việc vẫn tiếp tục nằm dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, các khe dựng và khả năng hỗ trợ xuất bản. Hộp thoại dựng trên Console đọc cùng các năng lực này và tôn trọng các controller cũ hơn chỉ có một builder độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID công việc hiện có. Sử dụng ID đó để theo dõi hoặc hủy công việc. Theo mặc định, controller khởi chạy tối đa hai bản dựng, hoặc một bản dựng trên builder đơn CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance sao cho phù hợp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi yêu cầu. Việc hủy một công việc đang xếp hàng sẽ xóa nó trước khi quá trình cài đặt hoặc thực thi diễn ra. Mỗi công việc đang chạy có thư mục mã nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các công việc đang xếp hàng và đang chạy xuất hiện trong chế độ xem **Phát hành** của dự án. Không gian làm việc toàn cục hiển thị các công việc đang hoạt động trên khắp các dự án. Người vận hành có thể hủy một công việc. Người xem có thể kiểm tra tiến trình của nó. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử công việc lưu giữ tên các biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Một công việc chưa hoàn tất được định danh là bị gián đoạn và sẵn sàng để kiểm tra. Hãy sử dụng một lần gửi mới để thử lại.

#### Triển khai một bản phát hành đã đạt chuẩn {#deploy-a-qualified-release}

Thực hiện dựng trên máy khớp với môi trường thực thi mục tiêu, bao gồm tệp thực thi Node, ABI và libc. Điểm đầu vào `release build` chạy ở tiền cảnh hỗ trợ các CI builder cô lập không có controller đang hoạt động. Một kho lưu trữ phát hành tương thích S3 dùng chung đã được cấu hình sẽ luân chuyển các bản phát hành đạt chuẩn giữa builder và controller. Chỉ mục chỉ được xuất bản sau khi toàn bộ các byte đã đến nơi. Các trình ghi hiện tại định địa chỉ từng payload theo SHA-256 và commit một chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời với các bản dựng khác nhau dưới cùng một ID không thể ghi đè lên payload thắng cuộc. Các phép đo đồng thời của cùng một bản dựng sẽ được hợp nhất vào chỉ mục hiện tại. Trình đọc sẽ xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản hoặc kéo dữ liệu từ kho lưu trữ dùng chung trước khi bật tính năng ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi sẽ vẫn giữ ở định dạng 1. Việc cập nhật nội dung của nó hoặc thực hiện sửa chữa sẽ xuất bản một ảnh chụp nhanh định dạng 2 đã được xác minh. Các ứng dụng đã được cài đặt sẵn vẫn sử dụng lựa chọn cục bộ của chúng. Điểm cuối S3 phải hỗ trợ thao tác PUT có điều kiện và ETag mạnh.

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

**Phát hành → Tạo một bản phát hành** cung cấp tùy chọn **Xuất bản bản dựng đã xác minh lên kho lưu trữ dùng chung** khi controller thông báo có đích đến đã được cấu hình. Cả hai client đều gửi cùng một công việc. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm tra vượt qua và các tạo phẩm được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra công việc và sử dụng `release push <id>` để đối soát bản dựng đã hoàn tất. Một builder cô lập vẫn có thể chạy bản dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng lệnh `release push` từ một máy đã được cấu hình.

**Phát hành → Triển khai** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID phát hành chính xác. Bước kiểm tra ban đầu là chỉ đọc. **Tìm nạp và xác minh** sẽ truyền một bản phát hành còn thiếu vào danh mục của controller và lặp lại bước kiểm tra tiếp nhận mục tiêu. Quá trình chuẩn bị cũng dàn dựng các tệp lưu trữ đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau cùng yêu cầu một bản phát hành còn thiếu sẽ chia sẻ chung lượt tải xuống. Một thư mục cục bộ chưa hoàn tất được giữ nguyên để phục vụ điều tra. Lệnh `stack start --release` tường minh có thể tự tìm nạp từ kho lưu trữ đã cấu hình. Cơ chế tự động tiếp tục sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Một quá trình truyền hoàn tất hoặc một luồng tiến trình không khả dụng không làm kết thúc quá trình khởi chạy. Sau khi triển khai, hãy kiểm tra các biên nhận khởi chạy và mức độ sẵn sàng của ứng dụng. Việc hoàn nguyên sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại một điểm khôi phục riêng cho stack khi quá trình di trú làm thay đổi dữ liệu lưu trữ bền vững.

Các khe dựng và quyền thuê triển khai bảo vệ các tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập. Các bản triển khai bất biến chờ tối đa năm phút cho một trình ghi đã xác định trên một node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 báo cáo tranh chấp ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm dụng và stack đang nắm giữ nó. Các node đã thu nhận khác được giải phóng trong khi chờ đợi. Một bước kiểm tra tiếp nhận mới sẽ đi trước thao tác thay đổi đầu tiên sau khi xảy ra tranh chấp. Một lệnh từ xa chưa được phân giải đòi hỏi phải kiểm tra lại. Tất cả các node mục tiêu phải có thể tiếp cận được để thu nhận quyền thuê của chúng cho một bản triển khai bất biến.

Thiết kế mặt phẳng điều khiển mô tả các ranh giới sở hữu và các kịch bản lỗi cho các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi lại Git package sở hữu nó trong
`artifacts[].packageSource`. Bản đồ `migrations` xác định các tệp migration được
theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo tường
minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục đầu vào được khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256,
cùng với đường dẫn đã biên dịch và SHA-256 từ closure đóng gói thực tế. Trình
build sử dụng cùng quyền sở hữu cơ sở dữ liệu và các giá trị ghi đè stack như
khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Khi
không có stack nào được chọn, nó kết hợp các stack đã cấu hình và từ chối các
binding xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà
không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong cơ sở
dữ liệu, cũng không kiểm kê mọi tệp mã nguồn được import. Một registry có thể
thay đổi khi thêm migration; dấu vân tay của nó tách biệt với bản đồ tệp
migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh
nội dung các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được
import giữ lại bản ghi của bên tạo. Việc thiếu bản ghi trong một artifact cũ hơn
có nghĩa là **không xác định (unknown)**, và một bản đồ tệp migration rỗng không
chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra archive mà không thực thi {#inspect-an-archive-without-running-it}

Sử dụng điểm truy cập công khai `@omnitron-dev/omnitron/release-archive` khi công
cụ cần kiểm tra ngoại tuyến các module đã biên dịch, tệp nhị phân native hoặc
tài nguyên tĩnh:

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
với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact của bên tiêu thụ, bên
tạo và mục tiêu ban đầu của nó, closure đã xác minh, cùng kích thước và SHA-256
của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng
`releasesRoot`.

Quá trình kiểm tra tái sử dụng cơ chế nạp bản phát hành, giải nén có giới hạn
và xác minh toàn bộ closure. Nó chấp nhận một mục tiêu khác với máy đang kiểm
tra và không bao giờ import mã ứng dụng, khởi động owner hay ghi nhận một cài
đặt. Các tệp được yêu cầu phải là thành phần thông thường vật lý. Việc băm được
thực hiện theo luồng; `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và
16 MiB mỗi yêu cầu. Có thể có tối đa 64 tệp được yêu cầu, ngoài điểm khởi chạy.
Các bản sao tạm riêng tư được dọn dẹp dù thành công hay thất bại. Các giới hạn
tài nguyên của trình xác minh toàn cây hiện có vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối chiếu với manifest tin cậy, chứ không
chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng
hay độ an toàn của migration. Một archive cũ không ghi nhận điểm khởi chạy đã
biên dịch, closure hoặc mục tiêu sẽ bị từ chối. Trình nạp dùng chung xác minh
tất cả các archive trong bản phát hành được chọn, do đó một artifact cùng cấp
bị thiếu hoặc hỏng cũng khiến việc kiểm tra bị từ chối.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một archive ứng dụng được kiểm tra chứa mã đã biên dịch, các dependency
production, các package tùy chọn đã cài đặt và các peer dependency đã phân
giải. Hãy build nó với hệ điều hành, kiến trúc, tệp nhị phân Node và libc mục
tiêu. `omnitron release show <release>` và **Releases → Built with** hiển thị
mục tiêu này. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON
cũng bao gồm digest của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bootstrap adapter của riêng mình. Việc cài đặt
cục bộ và từ xa bảo toàn cùng một đồ thị dependency đã đóng gói: các byte của
package, peer, dependency tùy chọn và danh tính module vẫn giữ nguyên như đã
được bản build chấp nhận. Một owner được cập nhật độc lập cung cấp khả năng giám
sát tiến trình và chính xác tệp thực thi Node; nó không thay thế các package
Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của owner
là các danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng cơ chế giải nén archive có giới hạn và xác minh
closure. Trước khi thực thi, chúng xác minh digest và kích thước của archive,
điểm khởi chạy đã biên dịch, đồ thị package riêng tư, toàn bộ payload, mục tiêu
và các tùy chọn Node được phép. Quá trình phân phối có kiểm tra chạy ngoại
tuyến, không cài đặt dependency hay liên kết lại đồ thị. Bất kỳ sự không khớp
nào đều từ chối thao tác kèm theo nguyên nhân; hãy build lại cho mục tiêu yêu
cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một archive đã cài đặt.

Việc xét duyệt từ xa và phân phối có kiểm tra sử dụng cùng một đầu dò owner
native đã được xác thực. Nó xác minh supervisor đã đăng ký, tiến trình đang
chạy, runtime được niêm phong và giao thức thực thi thường trú riêng tư Netron
phiên bản 1. Đầu dò đo lường mục tiêu bằng chính tệp thực thi Node thực tế của
owner, độc lập với controller và shell đăng nhập SSH. Quá trình xét duyệt so
sánh nền tảng, kiến trúc, phiên bản Node, native ABI, SHA-256 của tệp thực thi
và libc với bên tạo của từng artifact. Một commit framework trùng khớp không thể
thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó;
owner cung cấp liên kết thực thi. ID của owner, PID và epoch của controller được
kiểm tra trước khi phân phối, đăng ký và khởi chạy. Một giao thức không xác
định, daemon gắn ghép hoặc quyền cấp bị thay đổi sẽ từ chối thao tác. Các bước
kiểm tra này duy trì các yêu cầu về vai trò và cô lập bên nhận
(recipient-fencing) hiện có; chúng không phải là một giao dịch xuyên suốt các
node. Một owner cũ hơn có thể chạy SDK tương thích của chính ứng dụng mà không
cần tuyên bố các khả năng biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá
trị được ghi trong archive. Các đường dẫn module bổ sung, loader và preload
không thể được chứng thực. Sau khi khởi chạy, owner xác minh điểm đầu vào của
ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy giúp CLI và
Console phân biệt lịch sử phân phối với bản phát hành mà tiến trình thực sự
đang chạy.

### Diễn giải quá trình khởi chạy từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Node tiếp nhận đã khởi chạy ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe của ứng dụng trước khi thực hiện lại việc khởi chạy.

Controller có thể đọc thông tin chẩn đoán có phạm vi của bên nhận sau khi mất phản hồi SSH. Nó phân biệt giữa kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình bị thay đổi. Một lần khởi chạy một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn lưu trên node tiếp nhận.

Quá trình cấp phát hạ tầng (provisioning) có thể chờ tối đa hai phút khi các kiểm tra duy nhất chưa hoàn tất là các lần thăm dò sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi bản checkout của lập
trình viên. Bản phát hành được chọn của nó xác định archive và manifest dùng cho
các lần khởi chạy sau. Cấu hình của dự án đã đăng ký vẫn cung cấp thư mục làm
việc, môi trường, vị trí dữ liệu và hạ tầng. Một stack chưa từng chọn bản phát
hành nào vẫn tiếp tục khởi chạy từ cây làm việc của nó.

Quá trình xét duyệt so sánh các đầu vào mã nguồn của cấu hình với commit phát
hành. Các lệnh import tương đối có thể trỏ tới các cấu hình cùng cấp hoặc các
tệp dùng chung ở bất kỳ đâu trong cùng repository; các tệp đó và các thư mục cấu
hình đi kèm đều tham gia vào bước kiểm tra. Một liên kết tượng trưng (symlink)
được sử dụng và đích đã phân giải của nó đều tham gia: chỉ thay đổi liên kết
không thể âm thầm chọn một cấu hình khác có các byte hiện tại giống hệt nhau.
Mọi liên kết được sử dụng phải được Git theo dõi, bao gồm các liên kết trong
đường dẫn thư mục; đích đã phân giải của nó phải nằm trong cùng repository và
không được là đầu vào mã nguồn bị bỏ qua (ignored). Các quy tắc tương tự cũng áp
dụng cho các liên kết được sử dụng bởi các tệp cấu hình đi kèm. Liên kết không
được theo dõi hoặc thoát ra ngoài phạm vi, đích bị bỏ qua, mã được import từ
ngoài repository và mã nguồn bên trong Git submodule không có binding được xác
minh riêng sẽ bị từ chối xét duyệt.

Một lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập
hợp các tệp được kiểm tra. Các tệp runtime thông thường bị bỏ qua, chẳng hạn như
các secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là các đầu vào
runtime mà byte của chúng không được xác minh đối chiếu với commit phát hành.
Ngoại lệ này không làm cho mã import bị bỏ qua hoặc đích bị bỏ qua của một
symlink đang dùng trở nên hợp lệ. Biên nhận mã nguồn không chứng thực mọi tệp
hoặc dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng cần một
   điểm đầu vào được đóng gói và một đồ thị dependency production hoàn chỉnh.
   Các ứng dụng bootstrap phải tự phân giải Titan và Omnitron adapter tương thích
   của riêng mình. Mặc định bootstrap được đóng gói là `dist/bootstrap.js`. Đặt
   `releaseEntry` của ứng dụng để chọn một tệp JavaScript đã biên dịch khác bên
   trong package của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị xác minh các archive và dàn dựng (stage) chúng trong một
   thư mục riêng tư. Nó có thể chạy trong khi stack đang phục vụ lưu lượng. Một
   lần chuẩn bị thành công có thể báo cáo `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng dụng đang hoạt
   động vẫn sử dụng mã trước đó. Đối với một stack cục bộ được sở hữu độc lập,
   `declarations: "refresh-required"` có nghĩa là controller cần các khai báo từ
   ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn. Quản trị viên
   chạy `omnitron topology refresh <project> <stack> --release <release>` trong
   khi bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng
   ứng dụng. Kiểm tra lại việc xét duyệt và chạy `stack start <project> <stack>
   --release <release> --infrastructure preserve --dry-run` để rà soát các tài
   nguyên thực tế trước khi lên lịch dừng. Một cấu hình bố trí yêu cầu dừng vẫn
   sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ các cơ sở dữ liệu
   và các container khác của stack tiếp tục chạy, hãy rà soát
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau
   đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các
   ứng dụng, tắt tự động tiếp tục và bảo toàn quyền sở hữu hạ tầng cũng như bản
   phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ qua
   `--keep-infrastructure` khi kế hoạch đã rà soát bao gồm việc xóa container.
   Giữ sẵn bản phát hành trước đó hoặc cây làm việc để phục hồi.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   trạng thái sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn.
   Một lần khởi chạy thông thường tiếp theo, bao gồm cả quá trình phục hồi
   controller, sẽ chọn cùng manifest đó. Việc tải lại dự án bảo toàn mục phát
   hành vật lý.

Controller lưu trữ ID đã chọn và SHA-256 của manifest trong SQLite. Owner giữ
các ứng dụng ở trạng thái cô lập (fenced) trong khi định nghĩa của chúng thay
đổi. Nếu owner làm mất một xác nhận (acknowledgement) trong quá trình chuyển
đổi, hãy kiểm tra stack trước khi ban hành lệnh khởi chạy tường minh để hoàn tất
thao tác. Nội dung bản phát hành bị thay đổi hoặc thiếu sẽ chặn quá trình khởi
chạy.

Trước khi kiểm thử khả năng phục hồi sau sự cố controller, hãy kiểm tra xem
`execution.recovery.status` có là `ready` cho thế hệ mới hay không. Việc dừng
hoặc khởi chạy một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố
xảy ra trước chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các
ứng dụng của nó và supervisor phải chờ đối soát. Xem [Khôi phục sau sự cố
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để khôi phục phiên bản trước (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng
đã dừng và chạy lại chính lệnh khởi chạy đó với ID bản phát hành trước. Nếu
nguồn ban đầu là cây làm việc, hãy sử dụng `omnitron stack start <project>
<stack> --working-tree`. Lựa chọn này ảnh hưởng đến các lần khởi động lại sau
đó. Các migration cơ sở dữ liệu, thao tác ghi bên ngoài và sự kiện đến trong
thời gian ngừng hoạt động cần có kế hoạch tương thích và phục hồi riêng. Việc
khôi phục mã nguồn không khôi phục các dữ liệu đó.

Việc ghim cục bộ yêu cầu một owner thực thi độc lập đang kết nối trên macOS hoặc
Linux và digest của tệp thực thi Node được ghi lại tại thời điểm build. Một phần
phân bổ do controller khác sở hữu sẽ lấy bản phát hành của nó từ controller đó.
Một gateway cục bộ đang phục vụ thư mục tĩnh thuộc cây làm việc có thể thay đổi
không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng phụ thuộc vào script
hoặc symlink bên ngoài archive phải đóng gói dependency đó trước khi có thể
được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy sử dụng cùng quy trình chuẩn bị bản phát hành, dừng có xem xét và khởi động tường minh khi một stack cục bộ thêm hoặc gỡ bỏ ứng dụng. Một stack phát triển không được ghim phiên bản cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận bản phát hành (release admission) của Console sẽ hiển thị các bản đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ lại cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm các gói lưu trữ (archive) producer đầy đủ cho mọi ứng dụng được nhập. Chỉ riêng mã băm script của một shared worker không thể ghim được SDK mà nó import.
2. Xem xét và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị gỡ khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và container khác của nó phải được giữ nguyên.
3. Khởi động bản phát hành mới một cách tường minh. Owner sẽ xác minh chính xác các thế hệ đã dừng, hủy bỏ các trình theo dõi mã nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các bản đăng ký nằm ngoài đồ thị đích. Sau đó nó tiếp nhận quá trình khởi động theo thứ tự phụ thuộc như bình thường. Nhật ký (logs), artifact và hạ tầng đều được bảo toàn.
4. Xác minh bản phát hành quan sát được và tình trạng sức khỏe của từng ứng dụng. Sau khi bộ điều khiển bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại thao tác khởi động đã chọn một cách tường minh. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn SQLite đó. Quá trình khởi động và tự động tiếp tục không bao giờ tự ý gỡ bỏ các ứng dụng được giữ lại.

Để khôi phục (rollback), hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn lại tường minh bản phát hành trước của nó. Các bản đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ những artifact đã niêm phong ban đầu đó. Một kế hoạch cũ, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; chúng không được coi là một lần gỡ bỏ thành công.

Đối với các mở rộng đơn ứng dụng có thể hoàn tác trên bên nhận có công bố `stoppedStackReconciliation`, `omnitron stack check-release` và `omnitron stack start` chấp nhận `--infrastructure preserve --add-application <name>` (cho một ứng dụng độc lập không có phụ thuộc khởi động hoặc migration) và `--return-expansion <digest>` (cùng với `--deployment-review`) để quay về trạng thái ban đầu một cách sạch sẽ.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi stack dịch vụ dùng chung vẫn giữ đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có xem xét đối với tất cả các ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn công khai bền vững cho từng ứng dụng riêng lẻ, và không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không xem xét các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc (working tree) đã đăng ký hoặc từ một bản phát hành được chọn. Một máy chủ cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không đồng nghĩa với việc mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm vào (entry point) của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. `stack start --working-tree` thay đổi các lần khởi chạy sau cho tất cả các ứng dụng của stack và yêu cầu dừng có xem xét đối với stack đó. `project reread` bảo toàn bản phát hành được chọn. Hiện tại không có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã nguồn working-tree và mã nguồn bản phát hành. Đừng tự ý thay thế payload đã cài đặt hoặc định nghĩa lại một mục nhập owner để giả lập điều đó: làm vậy sẽ bỏ qua cơ chế lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu trữ bền vững trong quá trình khởi động, đọc lại (reread) và chẩn đoán, cùng với một chuyển đổi owner giới hạn phạm vi ở các ứng dụng được chọn. Nó phải bảo toàn danh tính các tiến trình khác, chịu được gián đoạn bộ điều khiển và giữ lại nguồn trước đó để khôi phục. Cho đến khi hợp đồng đó được triển khai và kiểm chuẩn, một stack chứa các dịch vụ khoa học hoặc sản xuất dùng chung tuyệt đối không được chuyển sang chế độ phát triển chỉ để sửa lỗi frontend.

### Sử dụng ứng dụng từ một dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được xây dựng độc lập. Bản phát hành producer đó phải tồn tại sẵn trong kho lưu trữ bản phát hành (release store) của bộ điều khiển. Lấy ID và `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng mã băm này tại mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Xây dựng consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các cổng kiểm duyệt (gates) của producer, kích thước và mã băm của gói lưu trữ, điểm vào đã đóng băng (frozen entry), nguồn gói và đích thực thi. Một gói lưu trữ cũ không có các bản ghi đó sẽ không thể nhập vào được. Bí danh (alias) của consumer chỉ thay đổi tên ứng dụng trong stack của nó; nó không xây dựng lại gói lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer và gói lưu trữ của nó, vì vậy nó vẫn tự hoàn chỉnh ngay cả khi bản phát hành producer độc lập bị xóa khỏi kho sau này. Các lượt nhập lồng nhau (nested imports) bảo toàn mọi tham chiếu producer cùng kết quả cổng kiểm duyệt độc lập của từng producer.

Trong mục **Releases → Artifacts**, hãy mở rộng nguồn của một ứng dụng để xem kho lưu trữ và commit của producer, commit của SDK, đích thực thi và chuỗi manifest. Kết quả văn bản và JSON trên CLI cũng hiển thị cùng nguồn gốc theo từng ứng dụng như vậy. Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản dựng của chính nó. Đây là các đầu vào bản dựng đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm ở mục **Deployment state**.

Các ứng dụng được nhập hiện tại sử dụng quy trình cài đặt bản phát hành **cục bộ** đã được xác minh. Hãy chuẩn bị và chọn bản phát hành consumer như đã mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong gói lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một giá trị `cwd` tường minh có thể chỉ định dữ liệu biến đổi bên ngoài, nhưng không được đưa mã runtime hoặc phụ thuộc từ một bản checkout phát triển trở lại. Một mục `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật watcher.

Quá trình chuẩn bị xác minh mã mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết (topology) vẫn chưa được biết cho đến khi khai báo của nó có sẵn thông qua vòng đời ứng dụng thông thường; một lượt nhập chưa được phân giải sẽ được báo cáo rõ ràng. Khi thay thế một bản phát hành được chọn, các kiểm tra migration sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được nhập sẽ bị từ chối trước khi thực hiện cấp phát tài nguyên hoặc thay đổi đăng ký. Thao tác này cần các khai báo triển khai do producer thu thập và một remote owner tương thích; một lượt nhập cục bộ không cấp các khả năng đó. Các local owner cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy (launch receipt). Bản phát hành được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào được xem là danh tính tiến trình hiện tại đã được xác nhận.

### Gắn artifact của bản phát hành vào một dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không cần khởi động tiến trình web nào. Trình xây dựng bản phát hành sẽ đưa artifact được tham chiếu vào, kiểm tra khai báo gắn kết (mount) và ghi lại bất kỳ chương trình migration nào đã khai báo. Việc xây dựng bản phát hành consumer đầu tiên không yêu cầu stack đang chạy hoặc bản cài đặt consumer có sẵn.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron xác minh payload đã cài đặt và gắn thư mục của nó ở chế độ chỉ đọc tại `target`. Phần chẩn đoán stack trong CLI và Console sẽ nêu tên ứng dụng, dịch vụ và đích vẫn đang chờ được chọn. Cấu trúc liên kết (topology) có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để liên kết đầu ra bền vững của nó với các byte đã được tiếp nhận cho lần khởi chạy đó. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider khởi tạo. Điều này không làm phát sinh phụ thuộc vào Omnitron đối với chính Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép đều khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo không rõ nguồn gốc hoặc từ chối thao tác yêu cầu thông tin đó. |

Siêu dữ liệu (metadata) sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra lỗi `RuntimeOriginVerificationError`. Những lỗi này không bao giờ trở thành ngữ cảnh `unavailable`. Các tiến trình con bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng một bản cài đặt đã được kiểm tra. Quá trình phát triển trên cây làm việc vẫn giữ nguyên đường dẫn nạp thông thường của nó.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập giữ nguyên bản phát hành, manifest, gói lưu trữ, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng bản phát hành được chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành được chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm lẫn là các lần triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu.
Các lượt nhập từ xa vẫn chịu sự ràng buộc của các giới hạn triển khai đã mô tả ở trên.

`ownerAttestation` có giá trị tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy của chủ sở hữu tiến trình (process-owner) hay sự xác minh liên tục đối với bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn không được báo cáo. SDK ứng dụng không thể tự thêm các khả năng mà owner không hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Thao tác này xác minh chính điểm vào thực tế của script; biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế cho việc này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hoặc tiến trình. Việc phân tích cú pháp (parsing) chỉ kiểm tra hợp lệ sáu trường danh tính; nó không tiếp nhận artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một bộ thu thập dữ liệu (data collector), hãy cam kết một phiên nạp dữ liệu (ingestion session) cùng ngữ cảnh này trước khi mở luồng bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước sau. Không gắn nhãn lại các hàng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime hiện tại của bộ tổng hợp. Hãy giữ rõ ràng việc thiếu hụt bằng chứng lịch sử.

### Đóng gói bản phát hành dành riêng cho dự án {#package-a-project-specific-release}

Sử dụng điểm vào không giao diện (headless) `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest có chữ ký riêng hoặc các artifact native. Đưa các tệp đã được phê duyệt vào một thư mục chuẩn bị (staging) mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các liên kết tượng trưng (symlink). Trình ghi gói lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ bản phát hành hiện có khi hai trình xây dựng hoàn tất cùng lúc.

## Xây dựng và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án đó. Commit dự án được chọn
quyết định cách bộ điều khiển lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer.
  Bộ điều khiển phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ gốc
  với mã băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng
  và kiểm tra các tệp gói đã cài đặt. Không cần có một bản checkout Omnitron
  nằm kề bên. Các tệp lưu trữ phải chứa `gitHead` đầy đủ; các gói cũ hơn không có
  bằng chứng đó không thể xác lập commit framework của chúng. Thông tin xác thực registry
  thuộc về cấu hình trình quản lý gói, không phải release manifest.
- **Các tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework cục bộ
  trong Git. Cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`.
  Trình dựng bản phát hành xây dựng độc lập commit đó từ nguồn đã chọn,
  so sánh nội dung gói với các tệp lưu trữ, kiểm tra mã băm SHA-512 trong lockfile
  và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ hay tên
  nhánh cụ thể nào. Một manifest do dự án sử dụng tự viết ra không thể tự nó
  xác lập nguồn gốc của gói.
- **Bản checkout liên kết.** Đối với việc phát triển framework, hãy trỏ các liên kết workspace tới một
  bản checkout Omnitron duy nhất. Bộ điều khiển xây dựng các gói được liên kết từ
  bản clone sạch của nó. Việc trộn lẫn các gói framework liên kết và từ registry sẽ làm bản dựng thất bại.

### Đọc kết quả bản dựng {#read-the-build-result}

Một manifest được lưu lại có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua
các bước kiểm tra của nó. CLI và Console diễn giải cùng một kết quả gate và artifact đã được ghi nhận.
`release build` thoát với mã **0** chỉ khi mọi kiểm tra được ghi nhận đều đạt và không có artifact nào
thất bại, **1** nếu có một kiểm tra hoặc artifact thất bại, và **2** khi các kiểm tra vắng mặt hoặc
chưa hoàn tất (bao gồm `--skip-gates`, hết thời gian chờ và các kiểm tra bị chấm dứt cưỡng bức). Lỗi thất bại được ưu tiên
hơn các kiểm tra chưa hoàn tất. Các tín hiệu và ngoại lệ dựng trước đó vẫn giữ nguyên
mã thoát khác 0 thông thường của chúng.

Console đánh dấu bản dựng không thành công là thất bại, hiển thị lý do cụ thể của gate hoặc
artifact, đồng thời giữ lại release ID, manifest, nhật ký và từng kết quả riêng lẻ
để chẩn đoán. Việc các bước kiểm tra bản dựng thành công không đồng nghĩa với việc được phép triển khai: quá trình xét duyệt đích đến,
nguồn, runtime, vai trò và vòng đời vẫn chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì
API của nhà cung cấp lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ
riêng, bản sao lưu (mirror) và kho lưu trữ cục bộ đều dùng chung một giao ước. Kho lưu trữ của gói
chính thức là giá trị mặc định do metadata của gói cung cấp, không phải yêu cầu bắt buộc
của nền tảng.

Đặt các giá trị mặc định của dự án bên cạnh các release gate hiện có trong tệp
`package.json` của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ
`refs/heads/...` yêu cầu commit chính xác phải thuộc nhánh đó; một giá trị đầy đủ
`refs/tags/...` yêu cầu commit phải khớp với thẻ (tag) đó. Việc bỏ qua trường này không ngụ ý `main`.
Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân theo một
thứ tự duy nhất: ghi đè lúc dựng, `omnitron.framework` đã commit, sau đó là metadata kho lưu trữ
của gói framework đã khóa. Các gói cũ không có metadata kho lưu trữ
sẽ dùng kho lưu trữ được khai báo của gói trình dựng. Quá trình phát triển liên kết sử dụng
bản checkout liên kết của nó trừ khi một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ
sẽ gây lỗi thay vì âm thầm chọn một nguồn khác.

Việc ghi đè có chủ đích cho từng bản dựng sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất kỳ
ghi đè môi trường không rỗng nào đều yêu cầu phiên quản trị viên hiện hành và một
ý định kiểm toán bền vững trước khi bản dựng bắt đầu. Các script nguồn và thiết lập môi trường
cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới danh nghĩa
người dùng hệ điều hành của bộ điều khiển. Bản kiểm toán ghi lại tên các biến môi trường, không bao giờ ghi
giá trị của chúng. Một đối tượng môi trường rỗng không cấu thành việc ghi đè.
Người vận hành vẫn có thể dựng các dự án đã đăng ký bằng thiết lập nguồn đã commit
và môi trường hiện có của bộ điều khiển. CLI cục bộ hoạt động với quyền truy cập hiện có của
người dùng hệ điều hành gọi lệnh; việc kiểm tra hợp lệ môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể kiểm tra hợp lệ cùng yêu cầu đó bằng hàm thuần túy
`parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`.
Hàm này trả về giao ước `FrameworkSource` và từ chối các trường không xác định, các ref
mơ hồ và thông tin xác thực; nó không tải mã nguồn hay cấp quyền dựng.

Hộp thoại dựng trên Console cung cấp các tùy chọn tương tự trong mục **SDK source**. Các bản dựng
thông thường không cần thêm trường nào. CLI và Console báo cáo kho lưu trữ đã chọn, ref
và commit chính xác trong tiến trình dựng. Các ghi đè được ghi nhận cùng yêu cầu dựng, và
manifest kết quả lưu giữ kho lưu trữ đã phân giải, commit chính xác cùng bất kỳ
ref bắt buộc nào. Console vô hiệu hóa tính năng ghi đè khi không có quyền quản trị viên hiện hành hoặc
khi một bộ điều khiển cũ hơn không báo cáo hỗ trợ; các bộ điều khiển đó vẫn giữ nguyên
hành vi chọn nguồn trước đây của chúng.
Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa
mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client riêng của pnpm.
Workspace sạch được chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình
người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng.
Registry theo phạm vi, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như quá trình cài đặt
cố định (frozen install). Việc xác minh tải xuống không bao giờ thực thi các hook vòng đời gói hoặc `.pnpmfile`.
Các byte nén gốc phải khớp với SHA-512 đã commit trước khi
nội dung của chúng có thể xác lập danh tính gói.

Chạy bộ điều khiển trong một môi trường thông thường không có các biến chuyển hướng kho lưu trữ/đối tượng Git
như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn từ chối
các ghi đè này vì chúng có thể làm thay đổi kho lưu trữ được kiểm tra.
Trình thực thi phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ
đòi hỏi phải xóa một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường
bán phần không được coi là một môi trường tiến trình cô lập. Các Git credential
helper và cấu hình SSH vẫn khả dụng.

### Dựng từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký cung cấp commit được chọn của nó; không
bắt buộc phải kết nối được tới dịch vụ lưu trữ dự án để clone các đầu vào cục bộ đó.
Hãy chỉ định tường minh một kho lưu trữ SDK cục bộ khi commit của nó chỉ có trên
máy dựng:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình dựng vẫn tạo các bản clone sạch, thực hiện cài đặt cố định và các gate
đã khai báo, đồng thời xác minh nội dung tệp lưu trữ. Cần có các phụ thuộc đã chuẩn bị sẵn hoặc một registry
có thể truy cập được; việc chọn Git cục bộ không tự làm cho các gói bị thiếu trở nên khả dụng.
Để dựng hoàn toàn ngoại tuyến, hãy chuẩn bị trước các phụ thuộc đó và mọi fixture của gate.

Việc công bố nguồn là một quan sát tách biệt tại thời điểm dựng. Một kho lưu trữ cục bộ
có thể là đầu vào dựng hợp lệ mà không cần phải được công bố từ xa. Lỗi mạng
hoặc lịch sử tổ tiên không khả dụng có trạng thái **unverified** (chưa xác minh), không phải bằng chứng cho thấy một commit
chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để xác lập việc đã công bố.
Chính sách `release.requireOnRemote` của stack quyết định liệu việc xác nhận đã công bố
từ xa có bắt buộc cho việc triển khai hay không. Khi bị bỏ qua hoặc là `false`, việc công bố
không phải điều kiện tiên quyết; một bản phát hành vẫn phải đáp ứng mọi yêu cầu khác.
Giá trị tường minh `true` vẫn được thực thi nghiêm ngặt, kể cả đối với các producer được nhập vào. Các ghi đè
nguồn không bỏ qua các gate, kiểm tra checksum hay chính sách đó. Các trạng thái này không bao giờ cho biết nơi một ứng dụng
đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, các phụ thuộc
và các gate đã khai báo phải có sẵn trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show`
xác định nguồn framework và số lượng gói. Dùng `--json` trên CLI để
kiểm tra các phiên bản npm đã ghi nhận và mã băm toàn vẹn. Trên một stack từ xa, một
bản phát hành từ registry yêu cầu chủ thể thực thi (execution owner) đã được xác minh và mục tiêu Node tương thích.
SDK ứng dụng của nó vẫn là đồ thị đóng gói chính xác được xác định bởi producer;
nó không bắt buộc phải dùng chung commit SDK với owner. Chỉ riêng việc nâng cấp backend có thể
để lại một owner cũ hơn tiếp tục phụ trách các ứng dụng.

Quá trình xét duyệt phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH
đã đăng ký, xác minh máy chủ và điểm cuối Netron riêng tư như lúc cài đặt. Nó
không suy luận tính tương thích từ phiên bản daemon công khai hay đòi hỏi một
ứng dụng phải dùng SDK của bộ điều khiển. Đầu dò chủ thể được quản lý từ xa hiện tại
hỗ trợ các cài đặt Linux systemd; cài đặt cục bộ xác minh chủ thể thường trú
và tệp thực thi native trên máy chủ cục bộ. Việc thay đổi owner hoặc quyền cấp của bộ điều khiển
sẽ làm mất hiệu lực bằng chứng. Một owner không khả dụng, mục tiêu chưa hoàn chỉnh hoặc daemon
gắn kết chặt sẽ dẫn đến việc bị từ chối trước bất kỳ quá trình di chuyển hay khởi động lại ứng dụng nào. Hãy khắc phục
điều kiện đã nêu và lặp lại bước kiểm tra phát hành; việc thay đổi nhãn bản dựng không
xác lập tính tương thích.

Ghim `--project-commit` để tái tạo một bản dựng. Đối với nguồn liên kết,
`--omni-commit` chọn một phiên bản. Đối với các gói từ registry, nó kiểm tra chính xác
commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tĩnh cho môi trường gateway của stack đó.
Quá trình triển khai giữ lại các thư mục bản dựng được gắn kết bởi các gateway đang chạy và đã dừng,
bao gồm cả các gateway cũ hơn gắn kết trực tiếp một bản dựng. Một liên kết
`current-<project>-<stack>` bị thiếu không xác định một bản dựng khác: điểm gắn kết
ban đầu vẫn được bảo vệ khỏi quá trình dọn dẹp lưu giữ. Các tab trình duyệt hiện có vẫn giữ
quyền truy cập vào các tài nguyên có mã băm nội dung của chúng khi một bản dựng mới hơn được phát hành.

`--keep-source` giữ lại các bản clone dựng sau khi thành công. `--skip-gates` ghi nhận
các gate ở trạng thái chưa chạy; nó không tạo ra một bản phát hành đã xác minh phù hợp cho một
stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace dưới dạng release gate, hãy khai báo tên
script của chúng trong tệp `package.json` của workspace. Ví dụ, đặt
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
khi cả hai script đều tồn tại. Mỗi script chạy lần lượt qua `pnpm run` theo thứ tự với thời hạn cho từng gate
(`1..1440` phút nguyên; các gate không được liệt kê mặc định là `120` phút và
mỗi `GateOutcome` ghi lại `timeoutMs`). Tên gate không xác định hoặc thời gian chờ nằm ngoài
phạm vi cho phép sẽ làm thất bại cả bản xem trước lẫn bản dựng, và trình dựng xác minh lại chính sách gate được ghim trong Git
cũng như nội dung script trước mỗi gate. Một script thất bại hoặc bị ngắt quãng
sẽ khiến mọi gate phía sau được đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace.
Một dự án cung cấp đồng thời cả danh sách này (hoặc `gateTimeoutMinutes`) và
`scripts/gates.mjs` sẽ không vượt qua bước kiểm tra hợp lệ.

Đọc kết quả gate và danh sách artifact trước khi triển khai. Manifest
mô tả những gì đã được dựng; nhật ký kiểm toán của daemon mô tả bản phát hành nào
một stack đã nhận.

## Hiểu rõ những gì đã được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một bản phát hành (release) là một bản build được lưu trữ có thể triển khai lên nhiều stack; việc build hoặc tải về bản phát hành đó không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Thông tin được xác lập |
| --- | --- |
| Manifest của bản phát hành | Các commit mã nguồn, các cổng kiểm tra build và các artifact đã đóng gói |
| Danh mục stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi audit `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì các probe đã đo lường, trên stack nào và tại thời điểm nào |
| Snapshot công bố Git | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, chọn dự án và mở **Releases**. Mục **Deployment state** liệt kê các stack của dự án, vị trí triển khai (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong phần chi tiết bản phát hành và chi tiết stack. Các liên kết stack và bản phát hành kết nối những chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đang chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. Nhãn **High host load** ghi nhận việc mức tải trung bình trong năm phút của máy chủ build vượt quá số lõi CPU tại thời điểm hoàn tất các bước kiểm tra; kết quả của các cổng kiểm tra vẫn được tách riêng.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình nhưng chỉ có stack từ xa đang chạy. Một bản phát hành lịch sử hiển thị cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang dùng bản build ấy sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh (verified launch receipt): mã định danh bản phát hành, mã SHA-256 của manifest gốc, mã SHA-256 của artifact, launch ID và thời điểm xác minh được đính kèm theo từng quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy quan sát được đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và tình trạng trộn lẫn nhiều bản phát hành đều được hiển thị rõ ràng. Biên nhận xác định artifact đã được chấp nhận khi khởi chạy; nó không kiểm tra liên tục mã nguồn đã được nạp vào bộ nhớ. Không bao giờ suy đoán danh tính khởi chạy từ bản ghi audit gần nhất, tên thư mục hay dấu vết build-cache. Một node không thể kết nối hoặc một yêu cầu kiểm kê bị lỗi vẫn ở trạng thái chưa xác định, chứ không phải đã dừng hoặc trống. Biên nhận khởi chạy tin cậy node, process owner của node và hệ thống tệp cục bộ; chúng không phải là chứng thực từ xa có chữ ký số để chống lại máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận của nó. Bộ đọc dùng chung yêu cầu hai giá trị này phải khớp nhau khi owner cung cấp generation. Cơ chế này bao phủ cả các thread worker, process pool và các ứng dụng chỉ có worker không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế tiến trình con sẽ làm biên nhận hiện tại mất hiệu lực. Đối với các ứng dụng đã cài đặt, quá trình thay thế tự động sẽ lặp lại bước xác minh tệp thực thi gốc và môi trường loader trước khi sinh tiến trình mới. Khi danh sách thành viên đã ổn định, owner kiểm tra lại bản phát hành đã cài đặt và chỉ xác nhận đúng các tiến trình con của supervisor và pool worker còn sống được quan sát xuyên suốt lần kiểm tra đó. Tệp bị thay đổi, quá trình tiếp nhận thất bại, thiếu worker hoặc dừng đồng thời đều sẽ giữ nguyên lý do ở trạng thái **unreported** một cách rõ ràng. Do đó, chu kỳ tái tạo worker thông thường vẫn có thể nhận lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước (resize) hoàn tất một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bởi một PID hợp lệ. Các owner phiên bản cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi bản sao (replica) vật lý mang generation và biên nhận riêng của nó; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` nghĩa là bằng chứng chưa đầy đủ, bao gồm trường hợp bản phát hành hiện tại chưa được báo cáo hoặc lịch sử/danh mục không khả dụng; `1` nghĩa là lệnh thực thi thất bại. Đầu ra JSON tách riêng `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON của `list` và `show` cũ hơn vẫn giữ trường `deployedOn` để tương thích và định danh ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy dùng **Inspect installed files** trên hàng Deployment state của stack, hoặc cờ `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem; thao tác này không bao giờ tự chạy trong quá trình thăm dò trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lần đọc của mình với các quan sát owner mới nhất về tiến trình, thời điểm bắt đầu và điểm vào (entry point), sau đó tính hàm băm cho các tệp lưu trữ còn giữ lại và bootstrap hiện tại. Controller đối chiếu mã SHA-256 của tệp lưu trữ **và số byte** với mọi manifest dự án khớp điều kiện.

Kết quả sẽ tách biệt bản phát hành nền tảng còn lưu giữ khỏi các chỉnh sửa đã cài đặt. Bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng thái **modified**. Các artifact được tái sử dụng có thể khớp với nhiều bản phát hành: tất cả các ứng viên đều được hiển thị ở dạng không rõ ràng (ambiguous). Bootstrap khớp chỉ là một phần của bước kiểm tra cài đặt; các tệp khác và bộ nhớ đã nạp vẫn chưa được chứng minh. Quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các tệp lưu trữ bị thiếu, backend của node không được hỗ trợ, tem build (build stamp) không khả dụng, lỗi danh mục và các thay đổi xảy ra trong lúc kiểm tra đều được báo cáo rõ ràng thay vì trở thành một kết quả khớp sai. Đầu ra JSON bổ sung thêm tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các trường hợp có chỉnh sửa, nhập nhằng hoặc kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra bị giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, tám tệp lưu trữ cho mỗi bản cài đặt, 512 MiB cho mỗi tệp lưu trữ và 2 GiB dữ liệu tệp lưu trữ đầu vào trên mỗi node. Các tiến trình con xử lý tệp lưu trữ có thời hạn 10 giây và đầu ra giới hạn; tác vụ trên đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do hết ngân sách thời gian. Các bản cài đặt lớn hơn hoặc trường hợp thiếu nguồn gốc đòi hỏi một cuộc điều tra tính toàn vẹn riêng. Không có đường dẫn tệp, biến môi trường hay nội dung tệp lưu trữ nào được chấp nhận từ người xem.

Nhãn trung tính **History: test** cho biết một lần triển khai đã được ghi nhận. **Git: publication recorded** nghĩa là manifest đã ghi nhận kết quả công bố mã nguồn hợp lệ. **Git: unpublished source** nghĩa là manifest đã ghi nhận kết quả phủ định, bao gồm cả nguồn cục bộ tường minh. **Git: unverified** nghĩa là trình build không thể xác minh được việc công bố. Các nhãn này mô tả bằng chứng về mã nguồn, không mô tả việc thực thi trên localhost, trạng thái tải lên kho artifact hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các ref từ xa đã lưu trong bộ nhớ đệm không thể xác nhận việc công bố. Các manifest cũ hơn vẫn giữ quan sát theo dõi từ xa yếu hơn do trình build của chúng tạo ra; việc nâng cấp Console không củng cố hay viết lại các biên nhận đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để việc nâng cấp không âm thầm làm mất hiệu lực các bản phát hành đã ghim hoặc thao tác rollback.

Các cấu hình được nhập giữ nguyên không gian tên (namespace) runtime của chúng. Trạng thái triển khai liên kết namespace đó với dự án/stack chuẩn và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn được giữ ở trạng thái chưa chắc chắn rõ ràng; không cần đăng ký thêm dự án nào.

Điểm vào `@omnitron-dev/omnitron/release-reading` an toàn cho trình duyệt xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi chạy, dừng hay triển khai bất cứ thứ gì.

## Danh tính dependency {#dependency-identity}

Đối với phát triển SDK cục bộ, chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các ghi đè tương đối dạng `file:` và `link:` phân giải từ workspace tiêu thụ trong hồ sơ phát triển (development profile), bao gồm cả các dependency bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các tệp lưu trữ đã commit.

Gói cục bộ (local bundle) mang theo các gói workspace và các ghi đè tệp lưu trữ `file:` cục bộ. Nó hỏi pnpm để lấy các ghi đè hiệu lực, xác thực tên gói của từng tệp lưu trữ, rồi ghi lại phiên bản và mã SHA-256 vào `BUNDLE.json`. Máy đích sẽ cài đặt đúng những byte đó. Một tệp lưu trữ bị thiếu hoặc nằm ngoài workspace nguồn của nó sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại một lần nữa trước khi hoàn tất gói; việc thay đổi tệp lưu trữ trong lúc đóng gói sẽ làm bản build thất bại. Nội dung tệp lưu trữ, cấu hình phân giải và các tệp khóa (lockfile) cũng tham gia vào bộ nhớ đệm build của ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các dependency trực tiếp và dependency tùy chọn dùng chung cơ chế ghi đè như các bên tiêu thụ bắc cầu. Các ghi đè phiên bản từ registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trên máy đích; cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một dependency lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ ghi đè tệp lưu trữ cục bộ, và xác minh một lần cài đặt sạch trước khi triển khai.

### Xác minh dependency từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên bản chính xác với mã SHA-512 đã lưu của bên xuất bản. Một lượt tải lên đã được chấp nhận, một thẻ phân phối (distribution tag) và một tarball có thể tải xuống có thể xuất hiện ở các thời điểm khác nhau. Hãy tải về theo tên gói và phiên bản chính xác từ một bộ nhớ đệm mới tinh để kiểm tra đúng chỉ mục giống như lúc cài đặt. Nếu thao tác đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Đối chiếu mã SHA-512 của các byte đã tải về với cả giá trị integrity trên registry lẫn biên nhận chuẩn bị (Omnitron 0.4.45 ghim Xec `0.13.11` và Kysera `0.10.8`). Khi toàn bộ lô khớp nhau, hãy cập nhật các manifest và lockfile cùng lúc. Giới hạn mọi ngoại lệ về độ tuổi phát hành tối thiểu (minimum-release-age) vào đúng một phiên bản gói chính xác đã được xác minh. Chạy hai bản build từ các bản checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và đích (target). So sánh runtime, các tệp lưu trữ ứng dụng và tài nguyên tĩnh, sau đó kiểm thử việc tiếp nhận (admission) các tệp lưu trữ kết quả trên runtime đích. Các bản đăng ký phát hành đang chạy vẫn tiếp tục tham chiếu tới digest gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong không gian làm việc của dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ xa sẽ gán một mã định danh thao tác (operation ID) cho việc cấp phát và phân phối qua các node của nó. Mở rộng **Transfer details** để sao chép mã định danh đó, dấu thời gian hoặc bản phát hành đã chọn. Hai stack dùng chung một máy chủ và cùng tên ứng dụng vẫn có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được giữ trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp báo cáo không có danh tính workspace. Console giữ các báo cáo đó phía sau một tùy chọn điều khiển tường minh. Sử dụng **Audit** để xem các lần khởi chạy đã ghi nhận và **Releases** để xem bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn liên kết {#validate-linked-source-checkouts}

Các ứng dụng phát triển có thể dùng chung một bản checkout Omnitron ngang hàng (sibling checkout). Trình build bản phát hành tái tạo lại bố cục tương đối đó bằng các bản clone sạch của những commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng quy trình xác thực này thông qua điểm vào chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối việc có nhiều gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra rằng các liên kết đã cài đặt và các manifest của gói đều tồn tại. Các dependency đã xuất bản không cần bố cục checkout ngang hàng. Không thay thế bước xác thực này bằng số lượng liên kết cho phép: việc thêm một mô-đun framework không làm thay đổi tính tái tạo của một bố cục.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Bản chứng thực ghi lại những gì các probe đã đo lường về một bản phát hành trên một stack được chỉ định.
Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` dàn dựng các probe riêng của bản phát hành trên node của stack và chạy chúng
dưới deployment lease của nó. Dự án cung cấp phần triển khai probe của mình.
Daemon sẽ ghi lại kết quả và nguồn gốc của các nguồn probe.

Để gửi một kết quả đã thu thập sẵn thay vào đó:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra tính mới của bản chứng thực
đối chiếu với lịch sử triển khai. Một lỗi probe đã được ghi nhận vẫn giữ nguyên là
lỗi; việc lưu trữ kết quả không biến nó thành một cổng kiểm duyệt đạt chuẩn.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và giữ thông tin xác thực của nó
trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull kiểm tra bản phát hành nhận được trước khi cung cấp nó ở cục bộ.
`--root <dir>` thay đổi thư mục gốc phát hành cục bộ. `push --repair` ghi lại các đối tượng
khi kho lưu trữ bị phát hiện hư hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên build node {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên những máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể truy cập trực tiếp. Đối với dịch vụ MinIO gắn với địa chỉ loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một route SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng cho mỗi lần truyền tải. CLI, các build job và Console đều sử dụng cùng cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ (local forwarding) tới địa chỉ loopback dạng số và cổng đã khai báo. Giới hạn khóa của tài khoản này chỉ được phép tới đích đó. Vô hiệu hóa các phiên shell, agent forwarding, PTY và remote forwarding. Một private key được mã hóa có thể chỉ định tên mục vault trong `ssh.passphrase`. Trước khi kích hoạt route, hãy xác minh dấu vân tay (fingerprint) của máy chủ SSH thông qua bước đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn phạm vi của quyền ghi (writer) vào các đối tượng của dự án tương ứng và chỉ cấp cho quyền đọc (reader) mức truy cập cần thiết để tải các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã được cấu hình. Bước kiểm tra này đọc cấu hình hiện tại. Xác nhận khả năng truyền tải thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo (pull) nó trên một máy chủ khác và so sánh mã băm SHA-256 của index. Một route SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra S3 index. Các endpoint loopback trên những máy khác nhau trỏ tới các dịch vụ tách biệt trừ khi route được cấu hình. Nâng cấp tất cả các client tham gia trước khi áp dụng cấu hình SSH tùy chọn hoặc ghi index định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi (writer) độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc (read-only) cho các consumer của dự án đó. Cấp cho writer quyền PUT có điều kiện và GET trên các đối tượng thuộc dự án của họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc. Một reader phải không thể ghi, một builder phải không thể ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh tới một index đã biết phải thất bại. So sánh mã băm (digest) của index thực tế và các byte của tệp lưu trữ sau khi thực hiện pull trên từng máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Vô hiệu hóa chuyển tiếp Unix-socket và chuyển tiếp ngược (reverse forwarding), agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho mỗi node và đảm bảo tài khoản có thể đọc các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` đang có hiệu lực và kiểm thử cả một đích được phép lẫn một đích bị từ chối. Lưu giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích của nó với các thao tác ghi có điều kiện. Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi có trailer không chữ ký giả mạo trong các điều kiện được ghi nhận trong khuyến cáo của nhà cung cấp. Một bucket bị cô lập và mạng riêng tư không thay thế việc xác minh chữ ký yêu cầu. [Khuyến cáo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Nếu không có `--yes`, lệnh prune chỉ báo cáo những gì sẽ bị xóa. Qua RPC (`OmnitronRelease.prune`)
và trong Console **Releases → Prune**, việc xóa yêu cầu mã băm `review` dạng hex 64 ký tự
do bản xem trước trả về (tham số cũ `apply: true` bị từ chối) và hỗ trợ
giới hạn phạm vi theo từng dự án. Quá trình cắt tỉa (prune) được áp dụng sẽ bảo vệ các bản phát hành được nêu trong các bản ghi
triển khai mới nhất và các lựa chọn stack đang hoạt động (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, cùng bằng chứng của worker
hoặc consumer). Nếu lịch sử đó không khả dụng
hoặc một bản phát hành được ghi nhận không có danh tính, thao tác cắt tỉa thông thường sẽ từ chối thực hiện. Cơ chế
bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact
khôi phục và điều tra các lần triển khai ngoài luồng (out-of-band) trước khi xóa.

Việc giữ lại artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó
vẫn phải tương thích với schema hiện tại. Xem
[Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và công cụ tài khoản thuộc về kho mã nguồn của ứng dụng.
Omnitron cung cấp kênh truyền tải node, điều phối triển khai và
địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Không gian tên (namespace)
được lấy từ tên dự án đã đăng ký, chuyển thành chữ hoa với các dấu câu được thay thế
bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án
tên là `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container
của nó sử dụng một tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư đóng vai trò là môi trường kiểm thử tích hợp
mà không biến danh tính của nó thành một phần của framework.

Các công cụ TypeScript phía vận hành có thể import `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và
`StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`.
Đây là điểm truy cập server/CLI: không đưa nó vào các bundle trình duyệt và để
daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. Các pipeline CLI và Console thông thường
vẫn là giao diện chính để chạy và theo dõi các đợt triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi dàn dựng (staging) một bản build. Để biết liệu nó
có đồng thời kích hoạt ứng dụng dự kiến hay không, hãy kiểm tra riêng biệt mục tiêu đã lưu và
biên nhận thực thi. Các hàm trợ giúp trong
`@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải là route dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện duy nhất không có thử lại (retry) hoặc phụ thuộc. Mục tiêu ràng buộc dự án, stack, ID node, commit của operator, bản sửa đổi (revision) và mã băm artifact. Node phải khớp với bước đó. |
| Đây có phải là yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID lần chạy và ID Pipeline, bản sửa đổi định nghĩa dự kiến, mục tiêu và mã băm rà soát tùy chọn. Một lần chạy có tham số hóa không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu lần chạy và bước Xec đơn lẻ đó thành công, mã thoát bằng 0 và dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi.
Nó loại bỏ các hàng không liên quan từ các controller cũ hơn vốn bỏ qua phạm vi.
Một route đã lưu không cấp bất kỳ thẩm quyền nào. Để biết trạng thái tiến trình hiện tại, hãy xem
[bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact của controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra các commit, cổng kiểm duyệt và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của nó.

## Chuẩn bị mà không làm hỏng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng biệt được định danh bằng phiên bản gói và mã băm (digest) của artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Nếu quá trình truyền tải, xác thực tệp lưu trữ hoặc kiểm tra đích thất bại, các tệp ứng dụng hiện có vẫn được giữ nguyên tại chỗ. Các bản phát hành đã kiểm tra không bao giờ cài đặt gói ngay khi nhận được. Đường dẫn gói phát triển kế thừa (legacy development bundle) tường minh có các bước kiểm tra cài đặt và engine riêng biệt; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm tra bị từ chối.

Biên nhận cài đặt ghi lại SDK và payload ứng dụng không thay đổi, danh tính bên sản xuất và bên tiêu thụ, đích thực thi chính xác và liên kết chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Quá trình chuẩn bị không thực thi đánh giá module ứng dụng. Một mục đã cài đặt phải vượt qua bước kiểm tra biên nhận trước khi thực hiện kiểm tra nội bộ khởi động (bootstrap introspection) hoặc chạy script; biên nhận bị thiếu hoặc bị chỉnh sửa không thể âm thầm biến nó thành một ứng dụng phát triển.

Đối với mỗi node, tất cả các artifact được chọn phải cài đặt và migrate thành công trước khi công bố các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, không có ứng viên nào trên node đó được kích hoạt. Các bước migration thành công trước đó có thể đã được commit: đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi lược đồ tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình công bố giữ nguyên định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp host tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử. Một ảnh chụp nhanh đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi công bố/đăng ký thất bại. Quá trình công bố nhiều tệp có thể bị gián đoạn; bước kiểm tra trước nâng cấp host sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh được các tiến trình đang chạy đã được khôi phục; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Xây dựng trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã công bố của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt đối tượng `publishedSource` dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | Mã SHA đầy đủ của A. Nhánh đang checkout, tham chiếu nhánh cục bộ và HEAD phải khớp với nhau. |
| `commit` | Mã SHA đầy đủ của B, một commit khác là hậu duệ của A. Tham chiếu theo dõi từ xa cục bộ và nhánh được remote công bố phải cùng trỏ tới B. |
| `remoteSha256` | Mã SHA-256 viết thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành xây dựng một ảnh chụp nhanh sạch từ tham chiếu theo dõi đã xác minh, giữ nguyên bản checkout đã đăng ký và các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối đều sẽ chặn bản cập nhật. Hãy giữ nguyên chính sách đó cho quá trình xem xét, chuẩn bị, kích hoạt và đối soát sau khi bị mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của thao tác đó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc bàn giao backend, hãy xác minh riêng mọi [biên nhận gắn kết lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử chọn lọc, bản dựng từ bên phát hành và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử chọn lọc:** xem trước các cổng kiểm thử mà
  một bản dựng sẽ chạy tại một bản sửa đổi được ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (truyền giá trị `--test-scope <digest>` được trả về sẽ ràng buộc bản dựng với
  đúng lựa chọn đó; lưu ý rằng các bản clone nông không có lịch sử `--test-base`
  không thể chứng minh được tập hợp bị ảnh hưởng). Các dự án triển khai cổng chọn lọc
  cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact của bên sản xuất
  cũng có thể thực thi `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Bản dựng từ bên phát hành và gói registry ngoại tuyến:** ủy quyền xây dựng bản phát hành
  cho một node phát hành đã đăng ký bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch dựng bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản dựng từ bên phát hành Linux x64 không có quyền truy cập registry trực tiếp,
  hãy cung cấp một bản sao ngoại tuyến đã xác minh thông qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` gốc:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản dựng web tĩnh và `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact gốc.
- **Áp dụng SDK đóng gói sẵn và chuẩn bị khôi phục:** đóng gói một bản sửa đổi Omnitron sạch
  bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng nó thông qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một stack tiêu thụ sang bản phát hành SDK registry mới, hãy chuẩn bị
  ảnh chụp nhanh khôi phục của nó bằng `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn ngừa lỗi `ChunkLoadError` khi người dùng vẫn mở các thẻ trình duyệt xuyên suốt
các lần triển khai frontend, hãy giữ lại các tài nguyên đã băm trước đó trong nhóm tài nguyên bất biến của host tại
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
của toàn bộ thư mục. Quá trình công bố từ chối các xung đột URL có byte khác nhau,
ghi lại một manifest đang chờ bền vững để phục hồi sau sự cố, và trả về phản hồi `404`
thực sự với `Cache-Control: no-store` cho các tài nguyên không tồn tại (không bao giờ trả về
trang HTML dự phòng của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward`
(theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)`, `publishLocalAssets` và
`verifyLocalAssets` (`LocalAssetProof`) từ
`@omnitron-dev/omnitron/operations`.

### Chuẩn bị gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu chuẩn bị (staging) trong lần chuyển giao Files **đầu tiên**.
Từ một bản checkout controller đã được dựng với chính sách ứng dụng đã xem xét, hãy dừng
ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động.
Một bản chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình
chuyển tiếp `preserve` kiểm tra hạ tầng đang chạy cũng như các cây nguồn và đích
đã xem xét. Việc quay lui cũng kiểm tra thế hệ được chọn.

Nếu bản phát hành thay đổi một module OpenResty hiện có, cả hai bên phải hỗ trợ
`--stage-gateway-lua`. Hãy thêm cờ này cùng với `--stage-direct-gateway` trong
lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644`
được phép thay đổi trong cây đã gắn kết. Thư mục phải tiếp tục được gắn kết ở chế độ chỉ đọc
trong cùng container gateway đó.

Trong thời gian dừng được giữ lại, bên nhận xác minh các byte đã gắn kết, kiểm tra
cấu hình và cho phép một lần tải lại sau khi xác thực. Nó phải quan sát được các worker
thay thế ổn định dưới cùng một tiến trình master. Cơ chế rào chắn bảo trì gateway sử dụng
thao tác compare-and-set bằng Redis Lua trên các khóa deploy và notice, đồng thời cả nâng cấp host và
triển khai ứng dụng đều xác minh `/` và `/api/main/health` (yêu cầu JSON
`status: "online"` và từ chối trang HTML dự phòng của SPA) dưới cùng một thế hệ
gateway và token thăm dò. Quá trình điều phối triển khai ứng dụng sử dụng
`OmnitronProject.dispatchReviewedRelease` (ràng buộc bộ đếm số lần thử dùng một lần
của controller để một lần điều phối bị gián đoạn có thể tiếp tục lại một cách an toàn một lần, yêu cầu 3 lần
quan sát trạng thái khỏe mạnh mới cách nhau ít nhất 5 giây và xác minh `builder.sdk` cùng
các handle của nhóm worker); các đợt triển khai Linux không cần giám sát cũng có thể được thực hiện thông qua
`pnpm exec xec update deploy <policy>`. Nếu thiếu phản hồi hoặc các worker bị trôi lệch,
hãy giữ lại cả hai bản dựng, bản ghi dừng và nhật ký của bên nhận. Đối soát
thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu một lần tải lên gateway trực tiếp bị từ chối trước khi công bố, CLI bên nhận sẽ thoát
với mã `GATEWAY_UPLOAD_REFUSED` và giữ nguyên nhật ký bên nhận mà không sửa đổi
bộ chọn đang hoạt động hoặc các ứng dụng đang chạy. Cả controller và CLI bên nhận
đều có thể xem xét một lần thử lại chỉ dành cho tệp tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec
khôi phục các đầu vào chuẩn bị ban đầu từ nhật ký chuẩn bị. Bước xem xét xác minh
yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang hoạt động
và bằng chứng từ chối (giao thức 1 kiểm tra bản tải lên bị từ chối duy nhất còn nguyên vẹn
khớp kích thước tệp lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối
có kiểu). Việc thử lại chỉ chuẩn bị cây tĩnh mà không cài đặt lại ứng dụng,
chuyển bộ chọn hoặc tải lại gateway.

Đối với một stack cây làm việc cục bộ có giữ lại các container, hãy xem
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và
chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang được gắn kết trực tiếp.
Sau khi khởi động nguội trên một stack cục bộ đã tắt không có bộ giám sát hạ tầng
đang hoạt động, trước tiên hãy xem xét các container được giữ lại bằng
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này
đánh dấu `coldGateway: true` và yêu cầu `--review <digest>` tường minh để ghi lại
`retainedGatewaySha256`), sau đó chạy
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Việc xác nhận gateway nguội vẫn giữ các ứng dụng ở trạng thái dừng (`savedStart: null`,
`launch: "separate-review-required"`) và không cấp phép khởi chạy, cập nhật SDK,
sao lưu hay migration cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng biệt các tài nguyên công khai bất biến.
Chọn một ID node hoặc `--local` và cung cấp `--request` cùng với chủ sở hữu và
danh mục nguồn đã ghim. Biên nhận báo cáo các tệp đã thêm và đã tái sử dụng.
Điều này có thể giữ các chunk đã băm cũ khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh bên nhận ẩn chạy dưới tài khoản dịch vụ
đã đăng ký với bộ mô tả tệp lưu trữ riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi công bố:
`omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và
bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và
thư mục khóa riêng tư, `omnitron fleet receive-static` truyền trực tiếp và xác thực
tệp lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối
ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp,
và `omnitron fleet gateway-operation` xử lý một đợt công bố đã được phê duyệt. Hãy chạy
quy trình triển khai đã xem xét thay vì gọi thủ công các worker này. Xem
[hướng dẫn nâng cấp host](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md).

Đối với các bản migration PostgreSQL bổ sung đòi hỏi phải chuẩn bị một bản phát hành quay lui
tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình migration registry
lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL
đã đăng ký (`xec migrate-release`), hãy xem
[Các bản migration PostgreSQL bổ sung đã xem xét](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ tải từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ sẽ làm bước kiểm tra trước thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được tách nhánh (fork) sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát mà không làm thay đổi liên kết Node toàn cục của host. Các bản nâng cấp Systemd bảo toàn ràng buộc runtime đã ghi nhận của unit. Các bước kiểm tra tình trạng riêng của ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor có phạm vi tường minh khi nâng cấp một host đang chạy các phần mềm khác.
