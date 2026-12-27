---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Bản phát hành và xác minh"
description: "Xây dựng từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên một stack và giữ lại đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# Bản phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc xây dựng một artifact khỏi việc triển khai nó. Một bản phát hành ghi lại **project commit** và **Omnitron commit** được dùng để xây dựng các ứng dụng của nó. Quá trình dựng chạy trong các bản clone sạch và lưu trữ các cổng kiểm tra (gates), artifact cũng như manifest của bản phát hành.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cung cấp cho bộ chạy bản dựng (build runner) một tài khoản đọc riêng. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong pnpm catalog của bạn và tệp lockfile registry tương ứng. Khi có bản checkout framework cục bộ, `omnitron sdk init` sẽ chuẩn bị một pnpm hook nhỏ cho repository phía consumer. Hãy commit hook đó cùng với lockfile đã được cập nhật. Dừng các ứng dụng đang chạy trên cây làm việc trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace của consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này xây dựng các gói đã chọn và xác minh phân giải vật lý (physical resolution) của chúng trên khắp các importer trong workspace. Một profile riêng tư dưới `.omnitron/dev-sdk` cung cấp các bản ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Hãy giữ lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ các bản dựng thành công, rồi làm mới các ứng dụng trực tuyến bị ảnh hưởng có chính sách theo dõi được bật trong stack cục bộ đã đặt tên. Frontend Vite có thể phục vụ các module đã dựng của những gói được chọn thông qua luồng HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt profile riêng lẻ. Tiếp tục với `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên, nhưng trình theo dõi (watcher) là một tiến trình foreground: nó sẽ dừng lại khi lệnh đó thoát.

Việc thay đổi lựa chọn trước tiên sẽ giữ lại bản cài đặt dependency và các kết quả dựng hiện tại trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK trước đó mà không cần dựng lại hay phân giải dependency lần nữa. Hãy đặt bộ nhớ đệm trên một ổ đĩa phát triển có đủ dung lượng cho số byte được giữ lại đã báo cáo. Một lần dựng lại một lần (one-shot) tường minh hoặc lần khởi động có rà soát cũng giữ lại một bản sao khôi phục khi lựa chọn đó đang hoạt động. Một lần trúng cache của Turbo vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình của SDK nêu tên giai đoạn tiếp theo và cho biết thời lượng của giai đoạn vừa hoàn thành cùng với tổng thời gian đã trôi qua. Giai đoạn kiểm kê (Inventory) đo đạc các tệp đã chọn. Giai đoạn lưu giữ (Retention) sao chép chúng và kiểm tra các bản sao. Giai đoạn xác minh (Verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm các dependency và các kết quả được tạo ra.

Các thao tác đọc tệp, kiểm tra đầu vào và sao chép độc lập chạy với mức độ đồng thời có giới hạn. Bằng chứng ghi lại nội dung, quyền (mode) và liên kết tượng trưng (symbolic link) theo thứ tự tất định. Nếu việc sao chép thất bại, tất cả các tiến trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục dàn dựng (staging) riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lần ghi bị gián đoạn mà không thể xác định được quyền sở hữu. Hãy dừng các tiến trình tiêu thụ mã nguồn trước khi khôi phục; việc hết thời gian chờ (timeout) không phải là bằng chứng cho thấy một tiến trình ghi cũ đã dừng.

Đối với một stack trên cây làm việc đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó vẫn giữ lại hạ tầng. Lấy bản rà soát khởi động mới trên trạng thái đã dừng đó, rồi truyền digest của nó cho trình theo dõi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Trình theo dõi sẽ dựng SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ ứng dụng đầu tiên được xác nhận sẽ thiết lập các biên nhận (receipt) của SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR của riêng chúng (`watch: false`) được báo cáo riêng. Thêm `--no-watch` để thực hiện một lần khởi động có rà soát duy nhất.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã được xác minh. Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ hiện tại của chủ sở hữu.
Sau khi dừng các ứng dụng đang sử dụng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Gói npm | `omnitron sdk registry` | Phiên bản đã cài đặt và SHA-512 khớp với lockfile registry đã đóng băng. |
| Kho lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của kho lưu trữ, mã băm lockfile, tệp gói đã cài đặt và các dependency bắc cầu của framework đều khớp. |

Đặt `omnitron.release.frameworkInput` trong manifest gói gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản dựng phát hành. Đối với bản phát hành vendored, hãy cung cấp bản sửa đổi (revision) đầy đủ của framework bằng `--omni-commit` và repository mã nguồn để tái tạo. Bộ dựng sẽ kiểm tra các kho lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Xây dựng lại artifact {#rebuilding-an-artifact}

Một bản dựng có mục tiêu (targeted build) phân giải cùng các tên stack như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với độ ưu tiên ghi đè khi trùng tên. Việc chọn artifact, các chương trình di trú cơ sở dữ liệu (database migration) và tệp tĩnh của gateway đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình dựng.

Hãy đăng ký thư mục chứa cấu hình ecosystem. Bộ dựng sẽ clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất đi ngược lên tới thư mục gốc của repository. Thư mục chứa lockfile đó quản lý việc cài đặt dependency, dựng workspace và các cổng kiểm tra. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` là một runtime dependency của mọi ứng dụng bootstrap. Trong quá trình đóng gói, bộ dựng phân giải điểm vào công khai (public entry point) của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ không vượt qua kiểm tra này trước khi tệp lưu trữ được ghi.

Dựng từ các commit sạch của dự án và framework cùng với các lockfile đã check-in và trình quản lý gói đã ghim của chúng. Dấu thời gian dựng (build timestamp) trong một gói framework sạch là thời điểm commit; bản ghi phát hành lưu lại thời điểm quá trình dựng thực sự chạy. Một bản xuất mã nguồn không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` tính bằng giây Unix nguyên cho dấu thời gian dựng. CI so sánh mã SHA-256 của hai tệp lưu trữ được biên dịch và đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Mã băm tệp lưu trữ giống nhau xác định các byte được phân phối. Tự thân chúng không xác định một tiến trình đang chạy, hay chứng minh rằng các dependency native được dựng cho macOS sẽ chạy trên Linux. Hãy sử dụng biên nhận khởi chạy (launch receipt) và runtime của máy đích khi kiểm tra một stack.

### Chọn nơi lưu trữ bản dựng {#choose-build-storage}

Bộ dựng native, danh mục phát hành, công cụ kiểm tra artifact và dọn dẹp đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong môi trường của cả controller và CLI để đưa các bản checkout mã nguồn, dependency dựng đã cài đặt, nhật ký và artifact lên một ổ đĩa chuyên dụng.

Hãy tạo các thư mục trên ổ đĩa dựng đã gắn (mounted) trước. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn gắn thay thế hay dự phòng sang ổ đĩa hệ thống. Các đầu ra dựng tạm thời sử dụng một thư mục riêng tư duy nhất dưới thư mục gốc tạm của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng tư đó; việc hoàn thành bình thường, thất bại hoặc hủy bỏ đều sẽ xóa nó đi. Việc chấm dứt đột ngột tiến trình dựng có thể để lại dữ liệu nháp. Hãy giữ đường dẫn thư mục gốc tạm ngắn gọn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm.

Việc chọn nơi lưu trữ thuộc về máy chủ (host). Các cấu hình ghi đè môi trường theo từng bản dựng không thể thay đổi các đường dẫn này. Thay đổi thư mục không tự động di chuyển danh mục hiện có: hãy bảo toàn các artifact và bản đăng ký của nó, đồng thời điều phối mọi việc di dời với các bản dựng và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt có rà soát thông thường của nó.

### Kiểm định bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các dependency trong từng bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm được dự án ghim. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của một bản checkout khác cũng tái sử dụng trạng thái và các liên kết workspace của bản checkout đó; chỉ có lockfile trùng khớp thôi không biến nó thành bản cài đặt của bản checkout này. Thay vào đó, hãy dùng chung [content-addressable store](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, chạy các kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Dùng `--offline` khi cài đặt nếu store đã chứa mọi gói bắt buộc. Thiếu một gói là một điều kiện tiên quyết bị thất bại. Hãy giữ nguyên lockfile, kiểm tra tính toàn vẹn của kho lưu trữ và các script dựng được phép. Chạy trực tiếp tệp nhị phân kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm vào trình quản lý gói thông thường đã vượt qua. Các dependency native phải khớp với Node, hệ điều hành và kiến trúc đã chọn.

Các kiểm tra trên bản sao làm việc bao phủ các tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự định và sử dụng bộ dựng hiện có. Nó tạo các bản clone mới, cài đặt từ lockfile đã đóng băng và ghi lại các cổng kiểm tra cũng như artifact đã khai báo. Đối với các kho lưu trữ framework vendored, hãy cung cấp bản sửa đổi mã nguồn đầy đủ của chúng và một repository cục bộ chứa bản sửa đổi đó; bộ dựng sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước tạo/khai báo phụ trợ, với việc đọc Turbo cache bị tắt. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi kho lưu trữ đã commit trước khi chạy cài đặt ứng dụng hoặc các cổng kiểm tra. Một Git repository cục bộ là nguồn được hỗ trợ và không yêu cầu phải push.

Các bản dựng gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK cũ trước đây, hãy giữ các công cụ dựng mà bản sửa đổi đó yêu cầu trên `PATH` của bộ dựng cô lập. Nếu các script dựng của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản dựng đã khai báo của gói trong cùng image, với cùng `PATH` và chính sách mạng, trước khi kiểm định toàn bộ bản phát hành. Biên nhận của bản dựng đầy đủ xác định các artifact kết quả.

Một thư mục controller cô lập giúp tách các bản đăng ký kiểm định và đầu ra khỏi registry của một controller đang chạy. Tạo một thư mục mới cho lần thử đó, giữ daemon của nó ở trạng thái dừng, và dùng cùng thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, có thể nằm lồng trong một monorepo. Khai báo các cổng kiểm tra thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc `scripts/gates.mjs` hiện có của nó, tuyệt đối không dùng cả hai. Nếu không có cả hai, manifest sẽ ghi nhận `not-run`; một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã vượt qua. `OMNITRON_HOME` cô lập trạng thái của controller, chứ không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng các thành phần đó cho các kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile cố định của nó. Cơ chế tái sử dụng bản dựng băm các quy tắc override hiệu lực của pnpm, thứ tự của chúng và nội dung archive override cục bộ. Do đó, các tệp được định danh theo phiên bản, bí danh (alias), bộ chọn theo gói cha và các mục loại bỏ phụ thuộc đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của archive tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các archive override cục bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã xác minh của chúng.

Gói nguồn cài đặt được bằng npm là một đầu ra khác. Các dạng override được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm nhắm vào phần tử con trực tiếp, trong khi override lồng nhau của npm cũng ảnh hưởng đến các phần tử hậu duệ sâu hơn. Omnitron từ chối chuyển đổi không được hỗ trợ thay vì mở rộng phạm vi ảnh hưởng của nó. Các archive cục bộ định danh theo phiên bản cũng yêu cầu đường dẫn bản phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt và xác minh cho đích đã chọn. Nó không nới lỏng các bước kiểm tra nguồn, lockfile, archive hay kiểm tra chấp nhận (admission) lúc chạy. Xem thêm [ngữ nghĩa override của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa override gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy sử dụng trình trợ giúp thông tin xác thực Git hoặc SSH agent để xác thực. Quá trình dựng bản phát hành từ chối các URL từ xa có chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc phân đoạn (fragment) trước khi clone hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng sẽ được báo cáo là **invalid manifest** kèm lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn thành. Danh mục (catalog) giữ lại không công bố siêu dữ liệu thô của nó, bao gồm cả các manifest của bên tạo (producer) được nhúng bên trong. Quá trình kiểm tra chấp nhận xác minh cùng các danh tính đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục manifest gốc đã xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực mã băm (digest) của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Nhóm dự án có thể gửi một tác vụ dựng trên controller từ CLI hoặc **Releases → Build** trong Console. Cả hai đều gửi đến cùng một dịch vụ Netron. ID tác vụ (job ID) trả về dùng để định danh công việc trên các client. Việc đóng client vẫn giữ tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, slot dựng và hỗ trợ xuất bản. Hộp thoại dựng trên Console đọc cùng các khả năng đó và tôn trọng các controller cũ hơn vốn chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Theo mặc định, controller khởi chạy tối đa hai tác vụ dựng, hoặc một trên máy dựng một CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình thực thể (instance) để khớp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Việc hủy một tác vụ đang xếp hàng sẽ gỡ bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy xuất hiện trong chế độ xem **Releases** của dự án. Không gian làm việc toàn cục hiển thị các tác vụ đang hoạt động trên khắp các dự án. Người vận hành có thể hủy một tác vụ. Người xem có thể kiểm tra tiến trình của nó. Ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Tác vụ chưa hoàn thành được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy tạo một lần gửi mới để thử lại.

#### Triển khai bản phát hành đủ điều kiện {#deploy-a-qualified-release}

Hãy dựng trên một máy khớp với đích thực thi, bao gồm tệp thực thi Node, ABI và libc. Điểm vào tiền cảnh `release build` hỗ trợ các trình dựng CI cô lập mà không cần controller đang hoạt động. Một kho lưu trữ bản phát hành tương thích S3 dùng chung được cấu hình sẽ truyền tải các bản phát hành đủ điều kiện giữa trình dựng và controller. Chỉ mục (index) được xuất bản sau khi toàn bộ byte đã đến nơi. Các trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và commit chỉ mục định dạng 2 (format 2) bằng lệnh PUT có điều kiện của S3. Các trình xuất bản đồng thời với các bản dựng khác nhau dưới cùng một ID không thể ghi đè payload thắng cuộc. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất với chỉ mục hiện tại. Trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản hoặc kéo từ kho dùng chung trước khi bật ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ nguyên định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa sẽ xuất bản một snapshot định dạng 2 đã xác minh. Các ứng dụng đã cài đặt trước đó tiếp tục sử dụng lựa chọn cục bộ của chúng. Endpoint S3 phải hỗ trợ lệnh PUT có điều kiện và ETag mạnh.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo có đích đến đã cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi mọi cổng kiểm tra đều đạt và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra tác vụ và dùng `release push <id>` để đối soát bản dựng đã hoàn thành. Một trình dựng cô lập vẫn có thể chạy dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID bản phát hành chính xác. Bước kiểm tra ban đầu chỉ đọc. **Fetch and verify** chuyển bản phát hành còn thiếu vào danh mục của controller và lặp lại quá trình kiểm tra chấp nhận đích. Bước chuẩn bị cũng dàn dựng sẵn các archive đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau cùng yêu cầu một bản phát hành bị thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn chỉnh được giữ nguyên để phục vụ điều tra. Lệnh tường minh `stack start --release` có thể tự tải từ kho đã cấu hình. Quá trình tự động khôi phục sử dụng lựa chọn đã cài đặt.

Trong khi khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Việc truyền tải hoàn tất hay nguồn cấp tiến trình không khả dụng không đồng nghĩa với việc khởi chạy đã hoàn tất ổn định. Sau khi triển khai, hãy kiểm tra các biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Việc rollback sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác kiểm tra chấp nhận và khởi chạy. Hãy kiểm tra tính tương thích cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu bền vững.

Các slot dựng và hợp đồng thuê triển khai (deployment lease) bảo vệ các tài nguyên khác nhau. Trên các node rời rạc, các dự án triển khai độc lập. Các lượt triển khai bất biến (immutable deployment) chờ tối đa năm phút đối với một trình ghi đã xác định trên node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 sẽ báo cáo tranh chấp ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm giữ và stack đang nắm giữ nó. Các node khác đã giành được quyền sẽ được giải phóng trong khi chờ. Một bước kiểm tra chấp nhận mới sẽ diễn ra trước thao tác biến đổi đầu tiên sau khi xảy ra tranh chấp. Một lệnh từ xa chưa được giải quyết cần được kiểm tra. Tất cả node đích phải truy cập được để giành hợp đồng thuê cho một lượt triển khai bất biến.

Thiết kế mặt phẳng điều khiển mô tả ranh giới quyền sở hữu và các kịch bản lỗi cho các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi nhận gói Git sở hữu nó trong `artifacts[].packageSource`. Ánh xạ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các mô-đun đầu vào được khai báo tường minh, bao gồm các registry có tên tệp không chứa `migrations`.

Mỗi đầu vào được khai báo ghi nhận đường dẫn nguồn, Git blob và SHA-256, cộng thêm đường dẫn đã biên dịch và SHA-256 từ bao đóng (closure) thực tế đã đóng gói. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và các ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi nhận các khai báo của stack đó. Khi không chọn stack nào, nó kết hợp các stack đã cấu hình và từ chối các liên kết xung đột. Nó xác minh các tệp vật lý và các byte nguồn đã commit mà không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong cơ sở dữ liệu, cũng không kiểm kê mọi tệp nguồn được import. Một registry có thể thay đổi khi thêm migration; dấu vân tay (fingerprint) của nó tách biệt với ánh xạ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh nội dung migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được import giữ lại bản ghi của bên tạo. Bản ghi bị thiếu trong một artifact cũ hơn mang nghĩa **unknown**, và một ánh xạ tệp migration rỗng không chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra archive mà không cần chạy nó {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra các mô-đun đã biên dịch, tệp nhị phân gốc hoặc tài nguyên tĩnh ngoại tuyến:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã rà soát, độc lập với kho lưu trữ đang được kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo và đích ban đầu của nó, bao đóng đã xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng việc tải bản phát hành, giải nén có giới hạn và xác minh toàn bộ bao đóng. Nó chấp nhận đích khác với máy đang kiểm tra và không bao giờ import mã ứng dụng, khởi chạy owner hay ghi nhận cài đặt. Các tệp được yêu cầu phải là thành phần tệp thông thường vật lý. Việc băm được thực hiện theo luồng (stream); `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể có tối đa 64 tệp được yêu cầu, ngoài đầu vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa cả khi thành công lẫn thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối với manifest tin cậy, chứ không chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay tính an toàn của migration. Một archive cũ không có thông tin ghi nhận về khởi chạy đã biên dịch, bao đóng hoặc đích sẽ bị từ chối. Trình tải dùng chung xác minh tất cả các archive trong bản phát hành đã chọn, vì vậy một artifact anh em bị thiếu hoặc bị hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp đích thực thi {#match-the-execution-target}

Một kho lưu trữ ứng dụng đã kiểm chứng chứa mã đã biên dịch, các gói phụ thuộc production, các gói tùy chọn đã cài đặt và các peer dependency đã phân giải của nó. Hãy build nó với hệ điều hành, kiến trúc, tệp nhị phân Node và libc đích. `omnitron release show <release>` và **Releases → Built with** sẽ hiển thị đích thực thi. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng bao gồm mã băm (digest) của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp bootstrap của riêng mình. Quá trình cài đặt cục bộ và từ xa đều giữ nguyên cùng một đồ thị phụ thuộc đã lưu trữ: byte của gói, các peer, các gói phụ thuộc tùy chọn và danh tính module vẫn là những gì đã được bản build chấp nhận. Một owner được cập nhật độc lập sẽ cung cấp cơ chế giám sát tiến trình và chính xác tệp thực thi Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của owner là hai danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng một cơ chế giải nén kho lưu trữ có giới hạn và xác minh bao đóng (closure). Trước khi thực thi, chúng xác minh mã băm và kích thước của kho lưu trữ, điểm khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload, đích thực thi và các tùy chọn Node được phép. Quá trình phân phối đã kiểm chứng (checked delivery) chạy ngoại tuyến, không cài đặt thêm phụ thuộc hay liên kết lại đồ thị. Bất kỳ sự không khớp nào cũng sẽ từ chối thao tác kèm theo nguyên nhân; hãy build lại cho đích yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một kho lưu trữ đã cài đặt.

Quá trình xét duyệt (admission) từ xa và phân phối đã kiểm chứng đều sử dụng cùng một đầu dò owner native đã xác thực. Nó xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime được niêm phong và giao thức thực thi thường trú Netron riêng tư phiên bản 1. Đầu dò đo lường đích bằng chính tệp thực thi Node thực tế của owner, độc lập với controller và SSH login shell. Quá trình xét duyệt so sánh nền tảng, kiến trúc, phiên bản Node, native ABI, SHA-256 của tệp thực thi và libc với bên tạo ra từng artifact. Một commit framework trùng khớp không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó; owner cung cấp liên kết thực thi (execution binding). Owner ID, PID và epoch của controller được kiểm tra trước khi phân phối, đăng ký và khởi chạy. Một giao thức không xác định, daemon bị gắn ghép hoặc quyền cấp (grant) đã thay đổi sẽ khiến thao tác bị từ chối. Các kiểm tra này duy trì những yêu cầu hiện có về vai trò và cô lập bên nhận (recipient-fencing); chúng không phải là một giao dịch xuyên suốt giữa các node. Một owner cũ hơn có thể chạy SDK tương thích của riêng ứng dụng mà không cần tuyên bố các khả năng biên nhận khởi chạy (launch-receipt) mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá trị được ghi lại trong kho lưu trữ. Các đường dẫn module bổ sung, loader và preload không thể được chứng thực. Sau khi khởi chạy, owner xác minh điểm vào của ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy (launch receipt) giúp CLI và Console phân biệt giữa lịch sử phân phối và bản phát hành mà tiến trình đang thực sự chạy.

### Diễn giải thao tác khởi chạy từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Node tiếp nhận đã khởi chạy ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe của ứng dụng trước khi lặp lại thao tác khởi chạy.

Controller có thể đọc chẩn đoán theo phạm vi của bên nhận sau khi phản hồi SSH bị mất. Nó phân biệt giữa kết quả đang chờ xử lý, hết thời gian chờ (timeout), mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi chạy một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn được giữ trên node tiếp nhận.

Quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi những kiểm tra duy nhất chưa hoàn tất là các lần thăm dò sức khỏe Docker đầu tiên. Nó kiểm tra lại cùng danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể tách biệt mã ứng dụng của nó khỏi bản checkout của lập trình viên. Bản phát hành đã chọn sẽ xác định kho lưu trữ và manifest được dùng cho các lần khởi chạy sau này. Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc, môi trường, vị trí dữ liệu và hạ tầng của nó. Một stack chưa từng chọn bản phát hành nào sẽ tiếp tục khởi chạy từ cây làm việc (working tree) của mình.

Quá trình xét duyệt so sánh các đầu vào mã nguồn của cấu hình với commit của bản phát hành. Các lệnh import tương đối có thể trỏ tới những cấu hình anh em hoặc tệp dùng chung ở bất kỳ đâu trong cùng repository; các tệp đó và các thư mục cấu hình được đóng gói kèm đều tham gia vào quá trình kiểm tra. Cả liên kết tượng trưng (symbolic link) được sử dụng lẫn đích đã phân giải của nó đều tham gia: việc chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có nội dung byte hiện tại giống hệt. Mọi liên kết được sử dụng đều phải được theo dõi (tracked), bao gồm cả các liên kết nằm trong đường dẫn thư mục; đích đã phân giải của nó phải nằm trong cùng repository và không thể là một đầu vào mã nguồn bị bỏ qua (ignored). Quy tắc tương tự cũng áp dụng cho các liên kết mà các tệp cấu hình đóng gói sử dụng. Các liên kết không được theo dõi hoặc trỏ ra ngoài phạm vi, đích bị bỏ qua, mã được import từ bên ngoài repository, và mã nguồn nằm trong một Git submodule không có liên kết xác minh riêng đều bị từ chối xét duyệt.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập hợp các tệp được kiểm tra. Các tệp runtime thông thường bị bỏ qua (ignored), chẳng hạn như các secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là các đầu vào runtime có nội dung byte không được xác minh đối chiếu với commit của bản phát hành. Ngoại lệ này không làm cho mã được import bị bỏ qua hoặc đích bị bỏ qua của một symlink đang dùng trở nên hợp lệ. Biên nhận nguồn (source receipt) không chứng thực mọi tệp hoặc dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành dự án cho đích thực thi cục bộ. Mỗi ứng dụng cần có một điểm vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng bootstrap phải tự phân giải bộ điều hợp Titan và Omnitron tương thích của riêng mình. Mặc định tệp bootstrap được đóng gói là `dist/bootstrap.js`. Hãy đặt `releaseEntry` của ứng dụng để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`. Quá trình chuẩn bị sẽ xác minh các kho lưu trữ và dàn dựng (stage) chúng trong một thư mục riêng tư. Nó có thể chạy trong khi stack đang phục vụ lưu lượng. Một quá trình chuẩn bị thành công có thể báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn dùng mã trước đó. Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"` có nghĩa là controller cần các khai báo từ ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn (preservation). Quản trị viên chạy `omnitron topology refresh <project> <stack> --release <release>` trong khi bản triển khai hiện tại đang phục vụ. Hãy kiểm tra mọi lỗi thu thập trên từng ứng dụng. Kiểm tra lại kết quả xét duyệt và chạy `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` để rà soát các tài nguyên thực tế trước khi lên lịch dừng. Một vị trí đặt (placement) yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>` và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các container khác của stack tiếp tục chạy, hãy rà soát bằng `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này sẽ dừng các ứng dụng, tắt tính năng tự động tiếp tục (automatic resume), đồng thời bảo toàn quyền sở hữu hạ tầng và bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ `--keep-infrastructure` khi kế hoạch đã rà soát có bao gồm việc gỡ bỏ container. Giữ sẵn bản phát hành trước đó hoặc cây làm việc để phục hồi khi cần.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh tính sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo mã nguồn. Một lần khởi chạy thông thường sau đó, bao gồm cả quá trình phục hồi controller, sẽ chọn cùng manifest đó. Việc tải lại dự án (project reload) sẽ bảo toàn mục nhập bản phát hành vật lý.

Controller lưu ID đã chọn và mã SHA-256 của manifest trong SQLite. Owner giữ cho các ứng dụng ở trạng thái bị cô lập (fenced) trong khi định nghĩa của chúng thay đổi. Nếu owner bị mất một xác nhận (acknowledgement) trong quá trình chuyển đổi, hãy kiểm tra stack trước khi ban hành lệnh khởi chạy tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn quá trình khởi chạy.

Trước khi kiểm thử khả năng phục hồi sau sự cố của controller, hãy kiểm tra xem `execution.recovery.status` có đang là `ready` cho thế hệ (generation) mới hay không. Việc dừng hoặc khởi chạy một ứng dụng sẽ làm mất hiệu lực của chứng chỉ trước đó. Một sự cố xảy ra trước khi có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của mình còn supervisor phải chờ đối soát. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để hoàn tác (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng lệnh khởi chạy đó với ID bản phát hành trước. Nếu nguồn ban đầu là cây làm việc, hãy dùng `omnitron stack start <project> <stack> --working-tree`. Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các lượt di chuyển cơ sở dữ liệu (database migration), thao tác ghi ra ngoài và sự kiện đến trong thời gian ngừng hoạt động cần có kế hoạch tương thích và phục hồi riêng. Việc hoàn tác mã nguồn không khôi phục các dữ liệu đó.

Việc ghim cục bộ yêu cầu một execution owner độc lập đang kết nối trên macOS hoặc Linux và mã băm của tệp thực thi Node được ghi nhận tại thời điểm build. Một phân bổ (allocation) thuộc sở hữu của controller khác sẽ lấy bản phát hành của nó từ controller đó. Một gateway cục bộ đang phục vụ thư mục tĩnh khả biến từ cây làm việc không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng phụ thuộc vào script hoặc symlink nằm ngoài kho lưu trữ phải đóng gói phần phụ thuộc đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy sử dụng cùng quy trình chuẩn bị release, dừng có rà soát và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển không ghim phiên bản (unpinned) cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận release (release admission) của Console sẽ hiển thị những bản đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi release được chọn thay đổi.

1. Giữ lại cấu hình trước đó, release và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và release mới, bao gồm đầy đủ các gói lưu trữ producer (producer archive) cho mọi ứng dụng được nhập (imported). Chỉ riêng mã băm script của một shared worker không đủ để ghim SDK mà nó import.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại (retained inventory) của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và những container khác của nó cần được giữ nguyên.
3. Khởi động release mới một cách tường minh. Owner sẽ xác minh chính xác các generation đã dừng, hủy bỏ các trình theo dõi mã nguồn (source watch) lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các bản đăng ký nằm ngoài đồ thị đích. Sau đó, nó cho phép khởi động bình thường theo thứ tự phụ thuộc. Nhật ký (log), artifact và hạ tầng đều được bảo toàn.
4. Xác minh release quan sát được và trạng thái sức khỏe của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh quá trình khởi động đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn trong SQLite. Quá trình khởi động hệ thống và tự động tiếp tục không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để hoàn tác (rollback), hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn lại release trước đó một cách tường minh. Các bản đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ những artifact đã niêm phong ban đầu đó. Một kế hoạch cũ (stale plan), tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; nó không được coi là một lần gỡ bỏ thành công.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer đã niêm phong của mình. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có rà soát đối với tất cả ứng dụng thuộc về stack cũ đó. Điều này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và cũng không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và release được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc (working tree) đã đăng ký hoặc từ một release được chọn. Việc sử dụng máy cục bộ, một bản checkout dự án làm `cwd`, và `watch: true` không đồng nghĩa với việc mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính release quan sát được và điểm vào (entry point) của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. Lệnh `stack start --working-tree` thay đổi các lần khởi chạy sau đó cho tất cả các ứng dụng của stack và yêu cầu một lần dừng có rà soát đối với stack đó. Lệnh `project reread` bảo toàn release đã chọn. Hiện tại không có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã trên cây làm việc và mã release. Đừng tự ý thay thế payload đã cài đặt hoặc định nghĩa lại một mục owner riêng để mô phỏng việc này: hành động đó bỏ qua cơ chế lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững trong các bước khởi động, đọc lại (reread) và chẩn đoán, cùng với quá trình chuyển đổi owner được giới hạn phạm vi cho các ứng dụng đã chọn. Nó phải bảo toàn danh tính của các tiến trình khác, chịu được sự gián đoạn của controller và giữ lại nguồn trước đó để hoàn tác. Cho đến khi hợp đồng đó được triển khai và kiểm chuẩn, một stack chứa các dịch vụ khoa học hoặc production dùng chung không được phép chuyển sang chế độ phát triển như một giải pháp vá lỗi frontend.

### Sử dụng ứng dụng từ một dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một producer release được build độc lập. Producer release đó phải tồn tại sẵn trong kho lưu trữ release của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng giá trị digest này tại **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình consumer:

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

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các cổng kiểm duyệt (gate) của producer, kích thước và digest của gói lưu trữ, điểm vào đóng băng (frozen entry), nguồn gói và đích thực thi (execution target). Một gói lưu trữ cũ không có các bản ghi đó sẽ không thể nhập được. Một bí danh (alias) của consumer sẽ thay đổi tên ứng dụng trong stack của nó; nó không build lại gói lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer và gói lưu trữ của nó, vì vậy nó vẫn tự chứa đầy đủ (self-contained) ngay cả khi producer release độc lập sau này bị xóa khỏi kho lưu trữ. Các lần nhập lồng nhau (nested import) bảo toàn mọi tham chiếu producer và các kết quả gate độc lập của từng producer.

Trong **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem repository và commit của producer, commit SDK, đích thực thi và chuỗi manifest của nó. Đầu ra dạng văn bản và JSON của CLI hiển thị cùng nguồn gốc theo từng ứng dụng này. Các trường nguồn ở cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các đầu vào build đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng cơ chế cài đặt release **cục bộ** đã xác minh. Chuẩn bị và chọn consumer release như mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong gói lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một `cwd` tường minh có thể trỏ đến dữ liệu có thể thay đổi ở bên ngoài, nhưng không được đưa mã runtime hay các phụ thuộc từ một bản checkout phát triển vào lại. Một mục `releaseFrom` không thể đồng thời ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật trình theo dõi (watcher).

Quá trình chuẩn bị xác minh mã mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết (prerequisite) và cấu trúc liên kết (topology) vẫn chưa được biết cho đến khi khai báo của nó khả dụng thông qua vòng đời ứng dụng bình thường; một lần nhập chưa phân giải được sẽ được báo cáo rõ ràng. Khi thay thế một release đã chọn, bước kiểm tra migration sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa đối với một ứng dụng được nhập sẽ bị từ chối trước khi thay đổi cấp phát hạ tầng (provisioning) hoặc đăng ký. Nó cần các khai báo triển khai do producer thu thập và một remote owner tương thích; việc nhập cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy (launch receipt). Release được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn kết artifact của release vào một dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong artifact của một ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không cần khởi động tiến trình web nào. Trình build release sẽ bao gồm artifact được tham chiếu, kiểm tra khai báo gắn kết (mount declaration) và ghi lại mọi chương trình migration đã khai báo. Việc build consumer release đầu tiên không yêu cầu stack đang chạy hoặc bản cài đặt consumer có sẵn nào.

Trước khi khởi động stack, hãy chuẩn bị và chọn consumer release. Omnitron xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc (read-only) tại `target`. Công cụ chẩn đoán stack trong CLI và Console sẽ nêu tên ứng dụng, dịch vụ và `target` vẫn đang chờ được chọn. Chế độ xem cấu trúc liên kết (Topology) có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để liên kết đầu ra bền vững của nó với các byte đã được chấp nhận cho lần khởi chạy đó. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế chèn phụ thuộc (dependency injection) của Titan trước khi các eager provider khởi tạo. Điều này không thêm phụ thuộc vào Omnitron cho chính Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép đều khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo không rõ nguồn gốc hoặc từ chối thao tác yêu cầu thông tin này. |

Siêu dữ liệu bị lỗi định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Những lỗi này không bao giờ trở thành ngữ cảnh `unavailable`. Các tiến trình con bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng một bản cài đặt đã kiểm tra. Môi trường phát triển trên cây làm việc vẫn giữ nguyên đường dẫn nạp thông thường.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập vẫn giữ lại release, manifest, gói lưu trữ, commit dự án và commit SDK của producer gốc. Consumer ghi lại release được chọn và bí danh ứng dụng một cách riêng biệt. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh một liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới release được chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một consumer release sẽ không bị nhầm lẫn là các bản triển khai xung đột. Bằng chứng consumer bị thiếu hoặc lỗi định dạng không bao giờ trở thành lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu của chúng. Các bản nhập từ xa vẫn chịu các hạn chế triển khai đã mô tả ở trên.

`ownerAttestation` được đặt tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy của process-owner hay xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn chưa được báo cáo. SDK của ứng dụng không thể tự bổ sung các khả năng mà owner không hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Lệnh này xác minh điểm vào script thực tế; các biến môi trường, Git HEAD của một bản checkout mã nguồn và phiên bản gói không thể thay thế được. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hoặc tiến trình. Việc phân tích cú pháp (parsing) xác thực sáu trường danh tính; nó không phê duyệt artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một trình thu thập dữ liệu, hãy commit một phiên thu nạp (ingestion session) kèm theo ngữ cảnh này trước khi mở một luồng dữ liệu bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước tiếp theo. Không gắn nhãn lại các bản ghi lịch sử hoặc thông điệp của producer khác bằng runtime của trình tổng hợp hiện tại. Hãy thể hiện tường minh các bằng chứng lịch sử bị thiếu.

### Đóng gói một release đặc thù cho dự án {#package-a-project-specific-release}

Sử dụng điểm vào không giao diện (headless) `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest đã ký riêng hoặc các artifact native. Đưa các tệp đã được phê duyệt vào một thư mục chuẩn bị (staging) mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi gói lưu trữ (archive writer) cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian (timestamp) của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ một release hiện có khi hai trình build hoàn thành cùng một lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án đó. Commit dự án được chọn sẽ quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer.
  Controller sẽ phân giải cấu hình registry của dự án, kiểm tra các tệp lưu trữ gốc
  đối chiếu với mã băm SHA-512 trong lockfile, xác minh source commit chung của chúng
  và kiểm tra các tệp package đã cài đặt. Không cần có một bản checkout Omnitron
  nằm cạnh. Các tệp lưu trữ phải chứa đầy đủ `gitHead`; các package cũ hơn không có
  bằng chứng đó sẽ không thể xác định được commit framework của chúng. Thông tin xác thực
  registry thuộc về cấu hình trình quản lý package, không nằm trong release manifest.
- **Các tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework
  cục bộ trong Git. Hãy cung cấp chính xác source commit bằng `--omni-commit <sha>`.
  Trình build bản phát hành sẽ tự động build độc lập commit đó từ nguồn đã chọn,
  so sánh nội dung package với các tệp lưu trữ, kiểm tra mã băm SHA-512 trong lockfile
  và xác minh các tệp package đã cài đặt. Không bắt buộc phải có nhà cung cấp hosting
  hay tên nhánh cụ thể nào. Bản thân một manifest do dự án sử dụng tự viết ra không thể
  tự chứng minh nguồn gốc package.
- **Linked checkout.** Đối với việc phát triển framework, hãy trỏ các liên kết workspace tới một
  bản checkout Omnitron duy nhất. Controller sẽ build các package được liên kết từ
  bản clone sạch của nó. Việc trộn lẫn các package framework dạng liên kết và từ registry sẽ làm quá trình build thất bại.

### Đọc kết quả build {#read-the-build-result}

Việc có một manifest được lưu lại nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua
các bước kiểm tra. CLI và Console diễn giải cùng một kết quả gate và artifact đã ghi nhận.
`release build` chỉ thoát với mã **0** khi mọi bước kiểm tra đã ghi nhận đều đạt và không có artifact nào
thất bại, **1** khi có một bước kiểm tra hoặc artifact thất bại, và **2** khi các bước kiểm tra bị thiếu hoặc
chưa hoàn tất (bao gồm `--skip-gates`, quá thời gian chờ và các bước kiểm tra bị ngắt). Trạng thái thất bại được
ưu tiên hơn các bước kiểm tra chưa hoàn tất. Các tín hiệu (signal) và ngoại lệ xảy ra sớm hơn trong quá trình build
vẫn giữ nguyên mã thoát khác 0 thông thường.

Console đánh dấu một bản build không thành công là thất bại, hiển thị lý do cụ thể từ gate hoặc
artifact, đồng thời lưu lại release ID, manifest, nhật ký và từng kết quả riêng lẻ
để phục vụ chẩn đoán. Việc các bước kiểm tra build thành công không đồng nghĩa với việc cấp phép triển khai: đích triển khai,
nguồn, runtime, vai trò và quá trình xét duyệt vòng đời vẫn sẽ chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí repository và mức độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì
API của nhà cung cấp hosting để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng,
bản sao (mirror) và repository cục bộ đều dùng chung một quy ước. Repository của package
chính thức chỉ là giá trị mặc định được cung cấp bởi metadata của nó, không phải yêu cầu bắt buộc của nền tảng.

Giữ các giá trị mặc định của dự án bên cạnh các release gate hiện có trong tệp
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
`refs/heads/...` yêu cầu chính xác commit đó phải thuộc về nhánh tương ứng; một giá trị đầy đủ
`refs/tags/...` yêu cầu nó phải khớp với tag đó. Việc bỏ qua trường này không ngầm định là `main`.
Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân theo một
thứ tự duy nhất: cấu hình ghi đè cho lần build, trường `omnitron.framework` đã commit, sau đó là metadata
repository của package framework đã được khóa trong lockfile. Các package cũ không có metadata repository
sẽ dùng repository được khai báo bởi package trình build. Quá trình phát triển dạng liên kết sử dụng
bản checkout đã liên kết trừ khi có nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ
sẽ báo lỗi thay vì âm thầm chọn một nguồn khác.

Một cấu hình ghi đè có chủ đích cho từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một repository SDK khác hoặc cung cấp bất kỳ
giá trị ghi đè biến môi trường khác rỗng nào đều yêu cầu một phiên quản trị viên hiện hành và một
ý định kiểm toán bền vững (durable audit intent) trước khi quá trình build bắt đầu. Các script mã nguồn và thiết lập
môi trường cho Git, trình quản lý package hoặc trình thông dịch có thể thực thi mã dưới quyền
người dùng hệ điều hành của controller. Bản ghi kiểm toán lưu tên các biến môi trường, không bao giờ lưu
giá trị của chúng. Một đối tượng môi trường rỗng không được coi là ghi đè.
Người vận hành vẫn có thể build các dự án đã đăng ký bằng các thiết lập nguồn đã commit
và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập hiện có của
người dùng hệ điều hành gọi lệnh; việc kiểm tra hợp lệ biến môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể xác thực cùng một yêu cầu đó bằng hàm thuần túy
`parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`.
Hàm này trả về hợp đồng `FrameworkSource` và từ chối các trường không xác định, ref mơ hồ
cũng như thông tin xác thực; hàm này không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản build
thông thường không cần thêm trường nào. CLI và Console báo cáo repository, ref
và commit chính xác đã chọn trong tiến trình build. Các giá trị ghi đè được ghi lại cùng yêu cầu build, và
manifest kết quả sẽ lưu giữ repository đã phân giải, commit chính xác cùng mọi
ref bắt buộc. Console sẽ vô hiệu hóa tính năng ghi đè nếu không có quyền quản trị viên hiện hành hoặc
khi một controller cũ hơn không báo cáo hỗ trợ tính năng này; các controller đó sẽ giữ nguyên
hành vi chọn nguồn trước đây.
Thông tin xác thực phải được giữ trong SSH agent hoặc credential helper của Git; các URL chứa
mật khẩu hoặc token HTTP sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client riêng của pnpm.
Workspace sạch được chọn sẽ cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình người dùng
cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng.
Các cấu hình scope registry, TLS và proxy tuân theo cùng thứ tự ưu tiên như quá trình
cài đặt đóng băng (frozen install). Việc xác minh bản tải xuống không bao giờ thực thi các hook vòng đời của package hay `.pnpmfile`.
Dữ liệu byte nén gốc phải khớp với mã SHA-512 đã commit trước khi
nội dung của chúng có thể xác lập danh tính package.

Hãy chạy controller trong một môi trường thông thường, không có các biến chuyển hướng repository hoặc đối tượng Git
như `GIT_DIR` hay `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn từ chối
các ghi đè này vì chúng có thể làm thay đổi repository được kiểm tra. Trình thực thi
bản phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ
đòi hỏi phải xóa một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường không đầy đủ
không được xem là một môi trường tiến trình cô lập. Các credential helper của Git
và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký sẽ cung cấp commit được chọn của nó; không cần
dịch vụ lưu trữ dự án phải truy cập được để clone các đầu vào cục bộ đó.
Hãy chỉ định tường minh một repository SDK cục bộ khi commit của nó chỉ có trên
máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản clone sạch, thực hiện cài đặt đóng băng và chạy các gate đã khai báo,
đồng thời xác minh nội dung tệp lưu trữ. Cần có sẵn các dependency đã chuẩn bị hoặc một
registry có thể truy cập được; việc chọn Git cục bộ không tự làm cho các package bị thiếu trở nên khả dụng.
Để build hoàn toàn ngoại tuyến, hãy chuẩn bị trước các dependency đó và mọi fixture của gate.

Việc công bố mã nguồn là một quan sát tách biệt tại thời điểm build. Một repository cục bộ
có thể là đầu vào build hợp lệ mà không cần phải được công bố lên từ xa. Lỗi mạng
hoặc không thể kiểm tra lịch sử phả hệ (ancestry) có trạng thái là **chưa xác minh**, không phải bằng chứng cho thấy một commit
chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để xác nhận việc công bố.
Chính sách `release.requireOnRemote` của stack quyết định xem việc xác nhận công bố từ xa
có bắt buộc cho quá trình triển khai hay không. Khi bị bỏ qua hoặc đặt là `false`, việc công bố không phải
điều kiện tiên quyết; bản phát hành vẫn phải đáp ứng mọi yêu cầu khác.
Giá trị tường minh `true` vẫn được thực thi bắt buộc, kể cả đối với các producer được nhập vào. Các ghi đè nguồn
không bỏ qua gate, kiểm tra checksum hay chính sách đó. Các trạng thái này không bao giờ biểu thị nơi một ứng dụng
đang chạy. Việc sử dụng ngoại tuyến cũng yêu cầu các nguồn đã chọn, các dependency
và các gate đã khai báo đều phải sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show`
cho biết nguồn framework và số lượng package. Sử dụng `--json` trên CLI để
kiểm tra các phiên bản npm và mã băm toàn vẹn (integrity digest) đã ghi nhận. Trên một stack từ xa, một
bản phát hành từ registry yêu cầu một execution owner đã được xác minh và mục tiêu Node tương thích.
SDK của ứng dụng vẫn giữ nguyên đồ thị đã đóng gói chính xác do producer xác định;
nó không bắt buộc phải dùng chung commit SDK với owner. Chỉ riêng việc nâng cấp backend có thể
vẫn để một owner cũ hơn tiếp tục quản lý các ứng dụng.

Quá trình xét duyệt bản phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH
đã đăng ký, cơ chế xác minh máy chủ và endpoint Netron riêng tư như lúc cài đặt. Nó
không suy luận tính tương thích từ phiên bản daemon công khai hay đòi hỏi một
ứng dụng phải dùng SDK của controller. Đầu dò managed-owner từ xa hiện tại
hỗ trợ các bản cài đặt Linux systemd; bản cài đặt cục bộ xác minh owner thường trú
và tệp thực thi native trên máy cục bộ. Việc thay đổi owner hoặc quyền cấp của controller
sẽ làm mất hiệu lực của bằng chứng. Một owner không khả dụng, mục tiêu chưa hoàn chỉnh hoặc
daemon bị gắn kết (coupled daemon) sẽ dẫn đến từ chối trước khi thực hiện bất kỳ migration hay khởi động lại ứng dụng nào. Hãy khắc phục
điều kiện được nêu và lặp lại kiểm tra bản phát hành; việc thay đổi build stamp không
tạo ra tính tương thích.

Ghim `--project-commit` để tái lập một bản build. Đối với các nguồn liên kết,
`--omni-commit` chọn một bản sửa đổi (revision). Đối với các package từ registry, tham số này kiểm tra chính xác
commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tĩnh (static bundle) cho môi trường gateway của stack đó.
Quá trình triển khai giữ lại các thư mục build đang được mount bởi các gateway đang chạy và đã dừng,
bao gồm cả các gateway cũ mount trực tiếp một bản build. Một liên kết
`current-<project>-<stack>` bị thiếu không làm định danh nhầm sang bản build khác: điểm mount ban đầu
vẫn được bảo vệ khỏi quá trình dọn dẹp theo chính sách lưu giữ. Các tab trình duyệt đang mở vẫn giữ được
quyền truy cập vào các tài nguyên gắn mã băm theo nội dung (content-hashed assets) của chúng khi một bản build mới hơn được xuất bản.

`--keep-source` giữ lại các bản clone build sau khi thành công. `--skip-gates` ghi nhận
các gate ở trạng thái chưa chạy; tùy chọn này không tạo ra một bản phát hành đã xác minh phù hợp cho một
stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace dưới dạng release gate, hãy khai báo tên script
của chúng trong tệp `package.json` của workspace. Ví dụ, đặt
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` khi cả hai script
đều tồn tại. Từng script chạy qua `pnpm run` theo đúng thứ tự. Một script bị thất bại hoặc bị ngắt
sẽ khiến mỗi gate đứng sau đó được đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace.
Một dự án cung cấp đồng thời danh sách này và `scripts/gates.mjs` sẽ không vượt qua bước xác thực.

Hãy đọc kết quả gate và danh sách artifact trước khi triển khai. Manifest
mô tả những gì đã được build; nhật ký kiểm toán của daemon mô tả bản phát hành nào
một stack đã tiếp nhận.

## Hiểu rõ những gì được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là một bản build được lưu trữ có thể triển khai lên nhiều stack; việc build hoặc tải xuống release không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều mà bằng chứng xác lập |
| --- | --- |
| Release manifest | Các commit mã nguồn, build gate và các artifact đã đóng gói |
| Danh mục stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi kiểm tra `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì các probe đã đo lường, trên stack nào và vào thời điểm nào |
| Ảnh chụp công bố Git (Git publication snapshot) | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Releases**. Mục **Deployment state** liệt kê các stack của dự án, vị trí triển khai, số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong phần chi tiết của release và stack. Các liên kết stack và release kết nối các chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận mức tải trung bình trong năm phút của máy chủ build vượt quá số lõi CPU khi quá trình kiểm tra kết thúc; kết quả của các gate vẫn được tách riêng.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình nhưng chỉ có stack từ xa đang chạy. Một release lịch sử nằm cạnh `test` không chứng minh được các tiến trình đó vẫn đang sử dụng bản build ấy sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh: ID release, SHA-256 của manifest gốc, SHA-256 của artifact, ID khởi chạy và thời gian xác minh được đính kèm theo mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy quan sát được đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner phiên bản cũ, manifest xung đột và tình trạng trộn lẫn nhiều release vẫn được hiển thị tường minh. Biên nhận xác định artifact được chấp nhận tại thời điểm khởi chạy; nó không kiểm tra liên tục mã đã được nạp vào bộ nhớ. Không bao giờ suy đoán danh tính khởi chạy từ bản ghi kiểm tra gần nhất, tên thư mục hoặc dấu hiệu build-cache. Một node không thể truy cập hoặc yêu cầu kiểm kê thất bại vẫn giữ trạng thái chưa xác định, chứ không phải đã dừng hay trống. Biên nhận khởi chạy tin tưởng vào node, tiến trình owner của nó và hệ thống tệp cục bộ; chúng không phải là chứng thực từ xa có chữ ký nhằm chống lại máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng OS.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` của biên nhận. Trình đọc dùng chung yêu cầu hai giá trị này phải khớp nhau khi owner cung cấp thông tin generation. Cơ chế này bao phủ các thread worker, process pool và các ứng dụng chỉ chạy worker không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế tiến trình con sẽ làm mất hiệu lực của biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, cơ chế thay thế tự động sẽ lặp lại bước xác minh tệp thực thi gốc và môi trường loader trước khi khởi tạo tiến trình mới. Khi thành phần tiến trình đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận chính xác các tiến trình con của supervisor và pool worker đang hoạt động được quan sát xuyên suốt lần kiểm tra đó. Tệp bị thay đổi, quá trình chấp nhận thất bại, thiếu worker hoặc lệnh dừng đồng thời sẽ giữ lý do ở trạng thái tường minh là **unreported**. Do đó, việc tái chế worker thông thường có thể lấy lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước hoàn thành một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một giá trị generation lỗi thời hoặc sai định dạng không thể được cứu vãn bởi một PID dương. Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi bản sao vật lý mang generation và biên nhận riêng; một hàng tổng hợp không bao giờ thay thế cho một bản sao không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm trường hợp release hiện tại ở trạng thái unreported hoặc lịch sử/danh mục không khả dụng; `1` có nghĩa là lệnh thất bại. Đầu ra JSON tách riêng `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ lại `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Inspect installed files** trên hàng Deployment state của stack, hoặc `--inspect-installed` trong CLI. Đây là một thao tác tường minh, chỉ đọc dành cho người xem; nó không bao giờ chạy trong quá trình polling trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lượt đọc của mình với các quan sát owner mới nhất về tiến trình, thời điểm khởi chạy và entry point, sau đó băm các tệp nén được lưu giữ và tệp bootstrap hiện tại. Controller đối chiếu giá trị SHA-256 của tệp nén **và số byte** với mọi manifest dự án phù hợp.

Kết quả sẽ tách biệt release nền được lưu giữ với các sửa đổi đã cài đặt. Một bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng thái là **modified**. Các artifact được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên đều được hiển thị ở trạng thái không rõ ràng. Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các tệp nén bị thiếu, backend node không được hỗ trợ, build stamp không khả dụng, lỗi catalog và các thay đổi xảy ra trong quá trình kiểm tra đều được hiển thị tường minh, thay vì trở thành một kết quả khớp giả. Đầu ra JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các trường hợp bị sửa đổi, không rõ ràng hoặc kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra có giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, tám tệp nén cho mỗi bản cài đặt, 512 MiB cho mỗi tệp nén và 2 GiB dữ liệu tệp nén đầu vào trên mỗi node. Các tiến trình con xử lý tệp nén có thời hạn mười giây và đầu ra giới hạn; tác vụ đọc đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do hết ngân sách thời gian. Các bản cài đặt lớn hơn hoặc bị thiếu nguồn đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hoặc nội dung tệp nén nào được chấp nhận từ người xem.

Nhãn trung tính **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** nghĩa là manifest đã ghi nhận kết quả công bố mã nguồn hợp lệ. **Git: unpublished source** nghĩa là nó đã ghi nhận kết quả phủ định, bao gồm cả trường hợp nguồn cục bộ tường minh. **Git: unverified** nghĩa là trình build không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng mã nguồn, chứ không phải việc thực thi trên localhost, trạng thái tải lên kho artifact hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các remote ref được lưu đệm không thể xác lập việc công bố. Các manifest cũ hơn vẫn giữ lại quan sát theo dõi từ xa yếu hơn do trình build của chúng tạo ra; việc nâng cấp Console không làm tăng độ tin cậy hay viết lại các biên nhận đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có vẫn tiếp tục đánh giá kết quả đã ghi nhận để một bản nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hoặc bản khôi phục.

Các cấu hình được nhập giữ nguyên namespace runtime của chúng. Trạng thái triển khai liên kết namespace đó với dự án/stack chính tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn được giữ ở trạng thái chưa chắc chắn tường minh; không cần đăng ký thêm dự án nào.

Điểm truy cập an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` xuất `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi động, dừng hay triển khai bất kỳ thứ gì.

## Danh tính phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp hook pnpm được quản lý. Các ghi đè `file:` và `link:` tương đối được phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các phụ thuộc bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các tệp nén đã commit.

Gói cục bộ mang theo các gói workspace và các ghi đè tệp nén `file:` cục bộ. Nó yêu cầu pnpm cung cấp các ghi đè có hiệu lực, xác thực tên gói của từng tệp nén, đồng thời ghi lại phiên bản và SHA-256 của gói đó vào `BUNDLE.json`. Đích triển khai sẽ cài đặt đúng những byte đó. Một tệp nén bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại một lần nữa trước khi gói cục bộ hoàn tất; việc thay đổi tệp nén trong quá trình đóng gói sẽ làm bản build thất bại. Nội dung tệp nén, cấu hình phân giải và các tệp lockfile cũng tham gia vào bộ nhớ đệm build của ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn sử dụng cùng một ghi đè như các thành phần tiêu thụ bắc cầu. Các ghi đè phiên bản registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trên đích triển khai; cây thư mục `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, xóa bỏ ghi đè tệp nén cục bộ và xác minh một lần cài đặt sạch trước khi triển khai.

### Xác minh phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một đợt phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên bản chính xác với mã SHA-512 đã lưu của bên xuất bản. Một lần tải lên được chấp nhận, một thẻ phân phối và một tarball có thể tải xuống có thể xuất hiện tại các thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một bộ nhớ đệm mới tinh để kiểm tra đúng chỉ mục như một lần cài đặt thực tế. Nếu lượt đọc này trả về `ETARGET` sau khi npm đã chấp nhận bản tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh SHA-512 của các byte đã tải xuống với cả giá trị toàn vẹn trên registry lẫn biên nhận chuẩn bị. Khi toàn bộ lô khớp nhau, hãy cập nhật đồng thời các manifest và lockfile. Giữ mọi ngoại lệ về độ tuổi phát hành tối thiểu giới hạn trong một phiên bản gói chính xác và đã được xác minh. Chạy hai bản build từ hai bản checkout sạch riêng biệt với cùng tệp thực thi Node, phiên bản pnpm và mục tiêu triển khai. So sánh runtime, các tệp nén ứng dụng và tài nguyên tĩnh, sau đó kiểm thử khả năng chấp nhận của các tệp nén kết quả đối với runtime mục tiêu. Các đăng ký release đang chạy thực tế vẫn tiếp tục tham chiếu đến các giá trị băm gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi động stack từ xa sẽ gán một ID thao tác cho quá trình cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung một máy chủ và cùng tên ứng dụng vẫn có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản trước có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó đằng sau một tùy chọn điều khiển tường minh. Sử dụng **Audit** để xem các lần khởi động đã ghi nhận và **Releases** để xem bằng chứng về artifact mà tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng phát triển có thể dùng chung một bản checkout Omnitron nằm liền kề. Trình tạo release tái lập bố cục tương đối đó bằng các bản sao sạch từ các commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng cơ chế xác thực này thông qua điểm truy cập chỉ dành cho Node là `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch sẽ từ chối trường hợp có nhiều thư mục nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra xem các liên kết đã cài đặt và các package manifest có tồn tại hay không. Các phụ thuộc đã xuất bản không cần bố cục checkout liền kề. Không thay thế cơ chế xác thực này bằng việc giới hạn số lượng liên kết cho phép: việc thêm một mô-đun framework không làm thay đổi khả năng tái lập của bố cục.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Một bản chứng thực (attestation) ghi lại những gì các probe đã đo đạc về một bản phát hành trên một stack được chỉ định.
Chỉ riêng việc build thành công không chứng minh rằng ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` đưa các probe riêng của bản phát hành lên node của stack và chạy chúng
dưới deployment lease của nó. Dự án cung cấp phần triển khai probe của mình.
Daemon ghi lại kết quả và nguồn gốc của mã nguồn probe.

Thay vào đó, để gửi một kết quả đã được thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới của bản chứng thực
đối chiếu với lịch sử triển khai. Một probe thất bại đã được ghi nhận vẫn giữ nguyên là
thất bại; việc lưu trữ kết quả không biến nó thành một gate đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực của nó
trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull kiểm tra bản phát hành nhận được trước khi cung cấp nó ở cục bộ.
`--root <dir>` thay đổi thư mục gốc bản phát hành cục bộ. `push --repair` ghi đè lại các đối tượng
khi phát hiện kho lưu trữ bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên build node {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể truy cập trực tiếp. Đối với dịch vụ MinIO được gắn vào loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một tuyến đường SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các build job và Console dùng chung cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Giữ trạng thái tắt đối với phiên shell, agent forwarding, PTY và remote forwarding. Một khóa riêng tư được mã hóa có thể chỉ định tên một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến đường, hãy xác minh dấu vân tay máy chủ SSH thông qua bước đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn phạm vi của writer trong các đối tượng thuộc dự án của nó và chỉ cấp cho reader quyền truy cập cần thiết để tải các bản phát hành đã được xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã cấu hình. Thao tác kiểm tra này đọc cấu hình. Xác nhận khả năng truyền tải thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo (pull) nó trên một máy chủ khác và so sánh mã băm SHA-256 của chỉ mục. Tuyến đường SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên các máy khác nhau trỏ tới các dịch vụ riêng biệt trừ khi tuyến đường được cấu hình. Hãy nâng cấp tất cả các client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi các chỉ mục định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực writer độc lập cho tiền tố của từng dự án và thông tin xác thực chỉ đọc cho các bên tiêu thụ của dự án đó. Cấp cho writer quyền PUT có điều kiện và GET trên các đối tượng thuộc dự án của họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành tổng hợp (synthetic release) trước khi gán hồ sơ làm việc. Một reader phải không thể ghi, một builder phải không thể ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh tới một chỉ mục đã biết phải thất bại. So sánh mã băm chỉ mục thực tế và các byte của tệp lưu trữ sau khi pull trên từng máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và reverse forwarding, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho mỗi node và đảm bảo tài khoản có thể đọc được các khóa công khai đã ủy quyền. Kiểm tra chính sách `sshd -T -C` đang có hiệu lực và thử nghiệm cả đích được phép lẫn đích bị từ chối. Lưu trữ thông tin xác thực SSH và S3 trong vault tương ứng của từng node.

Kiểm tra trạng thái hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích của nó với thao tác ghi có điều kiện. Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi với trailer không ký bị giả mạo trong các điều kiện được nêu trong khuyến cáo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không thay thế việc xác minh chữ ký yêu cầu. [Khuyến cáo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune sẽ báo cáo những gì nó sẽ xóa. Việc dọn dẹp được áp dụng sẽ bảo vệ
các bản phát hành được nêu tên trong các bản ghi triển khai mới nhất. Nếu lịch sử đó không khả dụng
hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp thông thường sẽ từ chối thực hiện. Cơ chế
bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact
khôi phục và điều tra các lần triển khai ngoài luồng trước khi xóa.

Giữ lại một artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó
vẫn phải tương thích với schema hiện tại. Xem
[Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe và công cụ tài khoản đặc thù của ứng dụng thuộc về kho mã nguồn
ứng dụng. Omnitron cung cấp giao vận node, điều phối triển khai và
địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Namespace
bắt nguồn từ tên dự án đã đăng ký, viết hoa toàn bộ với dấu câu được thay thế
bằng dấu gạch dưới. Các giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án
tên `sample` sẽ nhận `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó
sử dụng một tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư vẫn đóng vai trò là môi trường kiểm thử tích hợp
mà không biến danh tính của nó thành một phần của framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và
`StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`.
Đây là một điểm vào dành cho server/CLI: hãy giữ nó tách khỏi các bundle trình duyệt và để
daemon lưu giữ thông tin xác thực giao vận trong vault của nó. Các pipeline CLI thông thường và Console
vẫn là giao diện để chạy và theo dõi các lần triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị (staging) một bản build. Để biết liệu nó
có kích hoạt ứng dụng dự kiến hay không, hãy kiểm tra riêng target đã lưu và
biên nhận thực thi. Các hàm trợ giúp trong
`@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải tuyến đường dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec không điều kiện, không có cơ chế thử lại hay phụ thuộc. Target liên kết dự án, stack, ID node, commit của operator, bản sửa đổi (revision) và mã băm artifact. Node phải khớp với bước đó. |
| Đây có phải yêu cầu đã được xem xét không? | `matchesDeploymentRequest` so sánh ID lần chạy và ID Pipeline, bản sửa đổi định nghĩa dự kiến, target và mã băm xem xét tùy chọn. Một lần chạy có tham số hóa không đủ điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu cả lần chạy và bước Xec đơn lẻ đều thành công, mã thoát bằng 0 và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` khớp tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi (scoped discovery).
Nó loại bỏ các hàng không liên quan từ các controller cũ vốn bỏ qua phạm vi.
Một tuyến đường đã lưu không cấp bất kỳ quyền hạn nào. Đối với trạng thái tiến trình hiện tại, hãy xem
[bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact của controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra các commit, gate và artifact |
| `omnitron release attest <id>` | Ghi nhận kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm hỏng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng biệt được định danh theo phiên bản gói và mã băm (digest) của artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục hiện đang chạy. Lỗi truyền tải, xác thực lưu trữ hoặc kiểm tra đích sẽ giữ nguyên các tệp ứng dụng hiện có tại chỗ. Các bản phát hành được kiểm tra (checked releases) không bao giờ cài đặt gói khi mới đến. Đường dẫn gói phát triển kế thừa (legacy development bundle) tường minh có các bước kiểm tra cài đặt và engine riêng biệt; nó không phải là phương án dự phòng cho một bản phát hành được kiểm tra bị từ chối.

Biên nhận cài đặt (installation receipt) ghi lại SDK ứng dụng và payload không thay đổi, danh tính bên tạo (producer) và bên tiêu thụ (consumer), đích thực thi chính xác và ràng buộc chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Quá trình chuẩn bị không đánh giá mô-đun ứng dụng. Một mục đã cài đặt phải vượt qua kiểm tra biên nhận trước khi tiến hành kiểm tra cấu trúc bootstrap (bootstrap introspection) hoặc thực thi script; một biên nhận bị thiếu hoặc bị sửa đổi không thể âm thầm biến nó thành một ứng dụng phát triển.

Đối với mỗi nút, tất cả các artifact được chọn phải được cài đặt và migrate thành công trước khi xuất bản các định nghĩa khởi động (boot definitions) mới. Nếu một bước chuẩn bị thất bại, không có ứng viên nào trên nút đó được kích hoạt. Các bản migration thành công trước đó có thể đã được commit: đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Việc xuất bản bảo toàn các định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp máy chủ (host-upgrade contract) tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua thao tác thay thế tệp nguyên tử (atomic file replacement). Một bản chụp đăng ký riêng tư trên nút (on-node registration snapshot) hỗ trợ khôi phục cấu hình trước đó sau khi xuất bản/đăng ký thất bại. Quá trình xuất bản nhiều tệp có thể bị gián đoạn; bước kiểm tra trước (preflight) của quá trình nâng cấp máy chủ sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được rollback; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Xây dựng trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout đã đăng ký sạch cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã xuất bản của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận đúng ba trường.

| Trường | Bằng chứng yêu cầu |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ của nó và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác là hậu duệ của A. Ref theo dõi từ xa cục bộ (remote-tracking ref) và nhánh được công bố bởi remote đều phải trỏ tới B. |
| `remoteSha256` | SHA-256 viết thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành (issuer) xây dựng một bản chụp sạch từ ref theo dõi đã được xác minh, giữ nguyên bản checkout đã đăng ký và các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho việc xem xét, chuẩn bị, kích hoạt và đối soát sau khi mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định khác.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc chuyển giao backend (backend handoff), hãy xác minh riêng bất kỳ [biên nhận gắn kết lịch sử](./backend-handoff.md#historical-mounts) nào.

### Chuẩn bị sẵn gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu chuẩn bị sẵn (staging) trong lần phân phối Files **đầu tiên**. Từ một bản checkout controller đã được build với chính sách ứng dụng đã xem xét, hãy dừng lại ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động. Một bản chuẩn bị hiện có sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển tiếp `preserve` kiểm tra hạ tầng đang chạy cũng như các cây nguồn và đích đã được xem xét. Quá trình quay lại (return) cũng kiểm tra thế hệ (generation) được chọn.

Nếu bản phát hành thay đổi một mô-đun OpenResty hiện có, cả hai bên (peers) phải hỗ trợ `--stage-gateway-lua`. Hãy bao gồm tùy chọn này cùng với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với chế độ `0644` được phép thay đổi trong cây được gắn kết. Thư mục phải duy trì trạng thái gắn kết chỉ đọc trong cùng một container gateway.

Trong thời gian dừng được giữ lại (retained stop), bên nhận sẽ xác minh các byte đã gắn kết, kiểm tra cấu hình và cho phép một lần tải lại (reload) sau khi xác thực. Nó phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình chủ (master). Nếu thiếu phản hồi hoặc các worker bị lệch (drift), hãy giữ lại cả hai bản build, bản ghi dừng và nhật ký (journal) của bên nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu quá trình tải lên gateway trực tiếp bị từ chối trước khi xuất bản, CLI bên nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và giữ nguyên nhật ký của bên nhận mà không sửa đổi bộ chọn (selector) đang hoạt động hoặc các ứng dụng đang chạy. Cả controller và CLI bên nhận đều có thể xem xét một lần thử lại chỉ dành cho tệp tĩnh (static-only retry):

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hãy bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec sẽ khôi phục các đầu vào chuẩn bị ban đầu từ nhật ký chuẩn bị. Quá trình xem xét xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang hoạt động và bằng chứng từ chối (giao thức 1 kiểm tra tệp tải lên bị từ chối duy nhất chưa bị chạm tới khớp với kích thước lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối có định kiểu - typed refusal seal). Việc thử lại chỉ chuẩn bị sẵn cây tệp tĩnh mà không cài đặt lại ứng dụng, chuyển đổi bộ chọn hoặc tải lại gateway.

Đối với một stack trên cây làm việc cục bộ với các container được bảo toàn, hãy xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và chứng thực một thay đổi `lua/*.lua` cục bộ đối với các commit Git và các tệp được gắn kết đang hoạt động.

`omnitron fleet publish-assets` giữ lại riêng biệt các tài nguyên công khai bất biến (immutable public assets). Chọn một ID nút hoặc `--local` và cung cấp `--request` cùng với chủ sở hữu và các bản kiểm kê nguồn được ghim. Biên nhận báo cáo các tệp đã thêm và đã tái sử dụng. Điều này có thể giữ cho các chunk đã băm cũ luôn khả dụng cho trình duyệt qua một lần chuyển đổi.

Giao thức triển khai sử dụng các lệnh ẩn phía bên nhận chạy dưới tài khoản dịch vụ đã đăng ký với các bộ mô tả lưu trữ riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và kiểm tra danh tính bộ mô tả trước khi xuất bản: `omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền trực tiếp (stream) và xác thực gói lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản xuất bản đã được phê duyệt. Hãy chạy quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Đối với các bản migration PostgreSQL bổ sung yêu cầu chuẩn bị sẵn một bản phát hành quay lại tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình migration registry lịch sử (`reviewRegistryCliRelease`) và phối hợp với một chủ sở hữu dữ liệu PostgreSQL đã đăng ký (`xec migrate-release`), hãy xem [Các bản migration PostgreSQL bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh sách kiểm kê đang phục vụ (serving inventory) với cấu hình mà một daemon mới sẽ tải từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ sẽ khiến bước kiểm tra trước (preflight) thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp systemd bảo toàn ràng buộc runtime đã được ghi nhận của unit. Các kiểm tra tình trạng dành riêng cho ứng dụng phải vượt qua sau khi khôi phục.

Các nút mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor có phạm vi được chỉ định rõ ràng khi nâng cấp một máy chủ đang chạy phần mềm khác.
