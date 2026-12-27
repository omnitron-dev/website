---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Build từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên stack và giữ lại đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "a9e2452d7b24d583"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc build một artifact khỏi việc triển khai nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng của mình. Quá trình build chạy trong các bản clone sạch và lưu trữ các gate, artifact cùng manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cung cấp cho runner build một quyền đọc (reader) riêng biệt. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong danh mục pnpm của bạn cùng lockfile registry thu được. Khi có bản checkout framework cục bộ, `omnitron sdk init` sẽ chuẩn bị một pnpm hook nhỏ cho repository tiêu thụ. Hãy commit hook đó và lockfile đã cập nhật của nó. Dừng các ứng dụng trong working tree trước khi chuyển đổi các phụ thuộc đã cài đặt của chúng. Từ workspace tiêu thụ:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các gói đã chọn và xác minh độ phân giải vật lý của chúng trên các importer trong workspace. Một profile riêng tư dưới `.omnitron/dev-sdk` cung cấp các phần ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Giữ lệnh tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ các bản build thành công, rồi làm mới các ứng dụng đang trực tuyến bị ảnh hưởng có chính sách theo dõi được bật trong stack cục bộ được đặt tên. Một frontend Vite có thể phục vụ các module đã build của những gói được chọn thông qua luồng HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt profile riêng lẻ. Tiếp tục với `omnitron sdk dev --stack dev`. Lựa chọn đã lưu sẽ được giữ nguyên, nhưng watcher là một tiến trình tiền cảnh: nó dừng lại khi lệnh đó thoát.

Việc thay đổi lựa chọn trước tiên sẽ giữ lại bản cài đặt phụ thuộc và các đầu ra build hiện tại trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác các byte SDK trước đó mà không cần build lại hay phân giải phụ thuộc lần nữa. Hãy đặt bộ nhớ đệm trên một ổ đĩa phát triển có đủ dung lượng cho số byte được giữ lại đã báo cáo. Một lần build lại một lần (one-shot) tường minh hoặc một lần khởi động đã qua rà soát cũng giữ lại bản sao khôi phục khi lựa chọn đã được kích hoạt sẵn. Một lần trúng cache của Turbo vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK nêu tên pha tiếp theo và đưa ra thời lượng của pha đã hoàn thành cùng tổng thời gian đã trôi qua. Pha kiểm kê đo lường các tệp đã chọn. Pha lưu giữ sao chép chúng và kiểm tra các bản sao. Pha xác minh kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm các phụ thuộc và các đầu ra được tạo sinh.

Các thao tác đọc tệp, kiểm tra đầu vào và sao chép độc lập chạy với mức độ đồng thời có giới hạn. Bằng chứng ghi lại nội dung, quyền (mode) và các liên kết tượng trưng theo thứ tự tất định. Nếu việc sao chép thất bại, tất cả các writer đang hoạt động sẽ hoàn tất trước khi thư mục tạm riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lần ghi bị gián đoạn mà không thể xác định quyền sở hữu. Hãy dừng các tiến trình tiêu thụ mã nguồn trước khi khôi phục; hết thời gian chờ không phải là bằng chứng cho thấy một writer cũ đã dừng.

Đối với một stack working-tree đã dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó vẫn giữ lại hạ tầng. Lấy một bản rà soát khởi động mới trên trạng thái đã dừng đó, rồi truyền digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ ứng dụng được xác nhận đầu tiên sẽ thiết lập biên nhận SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR (`watch: false`) được báo cáo riêng. Thêm `--no-watch` để thực hiện một lần khởi động duy nhất đã qua rà soát.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã được xác minh. Thêm `--stack dev` để kiểm tra các biên nhận hiện có đối chiếu với các thế hệ hiện tại của chủ sở hữu.
Sau khi dừng các ứng dụng sử dụng dev SDK, hãy chọn lệnh khớp với bản phân phối trong lockfile dự án.

| Phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các gói npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với lockfile registry đã đóng băng. |
| Các tệp lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của tệp lưu trữ, mã băm lockfile, các tệp gói đã cài đặt và các phụ thuộc bắc cầu của framework khớp nhau. |

Đặt `omnitron.release.frameworkInput` trong manifest gói gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` và repository mã nguồn để tái tạo. Trình build sẽ kiểm tra các tệp lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi phân phối bị gián đoạn.

## Build lại một artifact {#rebuilding-an-artifact}

Một bản build có mục tiêu sẽ phân giải cùng các tên stack như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra trùng tên. Việc chọn artifact, các chương trình migration cơ sở dữ liệu và tệp tĩnh gateway đều sử dụng ánh xạ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng bản build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình build sẽ clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất ngược lên tới thư mục gốc của repository. Thư mục chứa lockfile đó quản lý việc cài đặt phụ thuộc, build workspace và các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` làm runtime dependency của mọi ứng dụng bootstrap. Trong quá trình đóng gói, trình build sẽ phân giải entry point công khai của nó bên trong đồ thị ứng dụng đã cài đặt. Một phụ thuộc Titan chỉ được cung cấp bởi workspace cha sẽ trượt bước kiểm tra này trước khi tệp lưu trữ được ghi.

Build từ các commit dự án và framework sạch với các lockfile đã check-in và trình quản lý gói đã ghim của chúng. Dấu thời gian build trong một gói framework sạch là thời gian commit; bản ghi phát hành lưu lại thời điểm bản build thực sự chạy. Một bản xuất mã nguồn không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` tính bằng giây Unix nguyên cho dấu thời gian build. CI so sánh mã SHA-256 của hai tệp lưu trữ được biên dịch và đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm tệp lưu trữ giống nhau giúp nhận diện các byte được bàn giao. Tự chúng không nhận diện được một tiến trình đang chạy, hay chứng minh rằng các phụ thuộc native được build cho macOS sẽ chạy được trên Linux. Hãy sử dụng biên nhận khởi chạy và runtime của máy đích khi kiểm tra một stack.

### Chọn bộ nhớ lưu trữ cho bản build {#choose-build-storage}

Trình build gốc, danh mục phát hành, kiểm tra artifact và dọn dẹp đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong môi trường của cả controller và CLI để đưa các bản checkout mã nguồn, phụ thuộc build đã cài đặt, log và artifact lên một ổ đĩa chuyên dụng.

Trước tiên, tạo các thư mục trên một ổ đĩa build đã được mount. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn mount thay thế hay lùi về dùng ổ đĩa hệ thống. Các đầu ra build tạm thời sử dụng một thư mục riêng tư duy nhất dưới thư mục gốc tạm của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng tư đó; khi hoàn tất bình thường, thất bại hoặc bị hủy, thư mục đó đều bị xóa. Việc kết thúc đột ngột tiến trình build có thể để lại dữ liệu tạm. Hãy giữ đường dẫn gốc tạm thật ngắn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm.

Việc chọn nơi lưu trữ thuộc về máy chủ. Các cấu hình ghi đè môi trường theo từng bản build không thể thay đổi những đường dẫn này. Việc thay đổi thư mục không tự di chuyển danh mục hiện có: hãy bảo toàn các artifact và đăng ký của nó, đồng thời điều phối mọi việc di dời cùng các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt bình thường, đã qua rà soát.

### Thẩm định một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt phụ thuộc trong từng bản checkout bằng mục tiêu Node và phiên bản pnpm đã được dự án ghim. Giữ `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của một bản checkout khác cũng tái sử dụng luôn trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng các lockfile khớp nhau không biến nó thành bản cài đặt của checkout này. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Dùng `--offline` khi cài đặt nếu kho lưu trữ đã chứa mọi gói bắt buộc. Một gói bị thiếu là một điều kiện tiên quyết thất bại. Giữ nguyên lockfile, kiểm tra tính toàn vẹn tệp lưu trữ và các script build được phép. Việc chạy trực tiếp một tệp thực thi kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng entry point thông thường của trình quản lý gói đã vượt qua. Các phụ thuộc native phải khớp với Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện diện trong lần chạy đó. Để phát hành, hãy commit mã nguồn dự kiến và sử dụng trình build hiện có. Nó tạo các bản clone mới, cài đặt từ lockfile đã đóng băng và ghi lại các gate cùng artifact đã khai báo. Đối với các tệp lưu trữ framework đã vendored, hãy cung cấp revision mã nguồn đầy đủ của chúng và một repository cục bộ chứa revision đó; trình build sẽ tái tạo và xác minh các byte của chúng. Quá trình tái tạo thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước tạo sinh/khai báo phụ trợ, với chế độ đọc cache Turbo bị tắt. Nó không thay thế bằng một danh sách tác vụ bộ phận. Kết quả phải khớp với mã SHA-512 của từng tệp lưu trữ đã commit trước khi chạy cài đặt ứng dụng hay các gate.
Một Git repository cục bộ là nguồn được hỗ trợ và không yêu cầu phải push.

Các bản build gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với một SDK lịch sử, hãy giữ các công cụ build mà revision đó yêu cầu trong biến `PATH` của trình build cô lập. Nếu các script build của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Hãy chạy bản build đã khai báo của gói trong cùng image, với cùng `PATH` và chính sách mạng, trước khi thẩm định bản phát hành đầy đủ. Biên nhận của bản build đầy đủ sẽ định danh các artifact thu được.

Một thư mục controller cô lập giúp tách các đăng ký thẩm định và đầu ra khỏi registry của một controller đang chạy. Tạo một thư mục mới cho lần thử đó, giữ daemon của nó ở trạng thái dừng và sử dụng cùng một thư mục cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc qua tệp `scripts/gates.mjs` hiện có của nó, tuyệt đối không dùng cả hai. Nếu không có cái nào, manifest sẽ ghi nhận `not-run`; một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` cô lập trạng thái của controller, không cô lập các cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra sẽ bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đóng băng của nó. Việc tái sử dụng bản dựng băm các quy tắc ghi đè pnpm đang có hiệu lực, thứ tự của chúng và nội dung các tệp lưu trữ ghi đè cục bộ. Do đó, các tệp được định danh theo phiên bản, bí danh, bộ chọn theo gói cha và việc loại bỏ phụ thuộc đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của tệp lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại đường dẫn tạm thời khác thì không. Các tệp lưu trữ ghi đè cục bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng ghi đè mà nó hỗ trợ hẹp hơn. Cụ thể, `parent>child` của pnpm nhắm vào gói con trực tiếp, trong khi ghi đè lồng nhau của npm cũng ảnh hưởng đến các gói con cháu ở tầng sâu hơn. Omnitron từ chối chuyển đổi không được hỗ trợ thay vì tự ý mở rộng phạm vi ảnh hưởng của nó. Các tệp lưu trữ cục bộ có định danh phiên bản cũng yêu cầu đường dẫn phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt được xác minh cho đích đã chọn. Nó không nới lỏng các bước kiểm tra tiếp nhận đối với mã nguồn, lockfile, tệp lưu trữ hay runtime. Xem thêm tài liệu gốc về [ngữ nghĩa ghi đè của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa ghi đè gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt định danh kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy dùng Git credential helper hoặc SSH agent để xác thực. Các bản dựng phát hành từ chối những URL remote chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi clone hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng được báo là **invalid manifest**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn tất. Danh mục sẽ giữ lại không công bố siêu dữ liệu thô của nó, bao gồm cả các manifest của producer được nhúng bên trong. Bước kiểm tra tiếp nhận xác minh cùng các định danh đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục manifest gốc đã được xác minh hoặc tạo bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa manifest đã chọn sẽ làm mất hiệu lực mã băm digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng trên controller từ CLI hoặc **Releases → Build** trong Console. Cả hai đều gửi đến cùng một dịch vụ Netron. ID tác vụ trả về dùng để định danh công việc trên các client. Đóng client vẫn giữ tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, slot dựng và hỗ trợ xuất bản. Hộp thoại dựng trên Console đọc cùng các khả năng đó và tương thích với các controller cũ hơn chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Theo mặc định, controller khởi chạy tối đa hai bản dựng cùng lúc, hoặc một bản dựng trên máy dựng đơn CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance để phù hợp với dung lượng CPU, bộ nhớ, ổ đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Hủy một tác vụ đang xếp hàng sẽ loại bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy hiển thị trong chế độ xem **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên tất cả dự án. Người vận hành có thể hủy một tác vụ. Người xem có thể kiểm tra tiến trình của nó. Ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Tác vụ chưa hoàn thành được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi yêu cầu mới để thử lại.

#### Triển khai một bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Thực hiện dựng trên máy khớp với đích thực thi, bao gồm tệp thực thi Node, ABI và libc. Điểm vào chạy trực tiếp `release build` hỗ trợ các máy dựng CI cô lập không có controller đang hoạt động. Kho lưu trữ phát hành dùng chung tương thích S3 đã cấu hình sẽ chuyển các bản phát hành đạt chuẩn giữa máy dựng và controller. Chỉ mục được xuất bản sau khi toàn bộ các byte đã được tải lên đầy đủ. Các trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và cam kết chỉ mục định dạng 2 bằng lệnh S3 PUT có điều kiện. Các trình xuất bản đồng thời với các bản dựng khác nhau dưới cùng một ID không thể ghi đè lên payload đã thắng cuộc. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất với chỉ mục hiện tại. Trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller xuất bản hoặc kéo dữ liệu từ kho dùng chung trước khi bật chế độ ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Chỉ mục cũ không thay đổi vẫn giữ ở định dạng 1. Việc cập nhật nội dung của nó hoặc thực hiện sửa chữa sẽ xuất bản một bản chụp định dạng 2 đã được xác minh. Các ứng dụng đã cài đặt sẵn vẫn sử dụng lựa chọn cục bộ của chúng. Điểm cuối S3 phải hỗ trợ PUT có điều kiện và ETag mạnh.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo có đích lưu trữ đã cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm tra đạt yêu cầu và các tạo tác được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra tác vụ và dùng `release push <id>` để đối soát bản dựng đã hoàn thành. Một máy dựng cô lập vẫn có thể chạy bản dựng trực tiếp và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một release ID chính xác. Bước kiểm tra ban đầu chỉ đọc. **Fetch and verify** chuyển bản phát hành còn thiếu vào danh mục của controller và lặp lại bước kiểm tra tiếp nhận đích. Quá trình chuẩn bị cũng dàn dựng sẵn các tệp lưu trữ đã cài đặt cho stack cục bộ. Các người vận hành trên các stack khác nhau cùng yêu cầu một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Thư mục cục bộ chưa hoàn chỉnh được giữ nguyên để điều tra. Lệnh `stack start --release` tường minh có thể tự tải từ kho đã cấu hình. Quá trình tự động khôi phục sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi của node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Việc truyền tải hoàn tất hoặc nguồn cấp tiến trình không khả dụng không đồng nghĩa với việc quá trình khởi chạy đã ổn định hoàn toàn. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Khôi phục ngược sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Kiểm tra tính tương thích cơ sở dữ liệu và giữ lại điểm khôi phục dành riêng cho stack khi một migration làm thay đổi dữ liệu lưu trữ bền vững.

Các slot dựng và quyền thuê triển khai bảo vệ những tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập. Các bản triển khai bất biến chờ tối đa năm phút cho một trình ghi đã được định danh trên node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 sẽ báo cáo xung đột ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm dụng và stack đang giữ nó. Các node đã giành được khác sẽ được giải phóng trong khi chờ. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết cần được kiểm tra. Tất cả các node đích phải kết nối được để giành quyền thuê cho một bản triển khai bất biến.

Thiết kế mặt phẳng điều khiển mô tả ranh giới quyền sở hữu và các kịch bản lỗi cho máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một tạo tác ứng dụng ghi lại gói Git sở hữu nó trong `artifacts[].packageSource`. Ánh xạ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256, cộng với đường dẫn đã biên dịch và SHA-256 từ closure đóng gói thực tế. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Khi không có stack nào được chọn, nó kết hợp các stack đã cấu hình và từ chối các ràng buộc xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong cơ sở dữ liệu, cũng không kiểm kê mọi tệp mã nguồn được import. Một registry có thể thay đổi khi thêm migration; dấu vân tay của nó tách biệt với ánh xạ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh phần thân các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được import giữ lại bản ghi của producer. Bản ghi bị thiếu trong một tạo tác cũ hơn có nghĩa là **unknown**, và một ánh xạ tệp migration rỗng không chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra tệp lưu trữ mà không cần chạy {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra ngoại tuyến các module đã biên dịch, tệp nhị phân gốc hoặc tài nguyên tĩnh:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được rà soát, độc lập với kho lưu trữ đang kiểm tra. Kết quả bao gồm tạo tác tiêu thụ, producer và đích ban đầu của nó, closure đã được xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu. Kho mặc định có thể được ghi đè bằng `releasesRoot`.

Việc kiểm tra tái sử dụng quy trình nạp bản phát hành, giải nén có giới hạn và xác minh toàn bộ closure. Nó chấp nhận một đích khác với máy kiểm tra và không bao giờ import mã ứng dụng, khởi chạy một owner hoặc ghi nhận việc cài đặt. Các tệp được yêu cầu phải là thành viên tệp thông thường vật lý. Việc băm được thực hiện theo luồng; `includeContents` cho phép tùy chọn tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa khi thành công cũng như khi thất bại. Các giới hạn tài nguyên hiện tại của trình xác minh toàn cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối chiếu với manifest đáng tin cậy, chứ không chứng minh quyền triển khai, các cổng phát hành đã vượt qua, hành vi ứng dụng hay tính an toàn của migration. Một tệp lưu trữ cũ không có bản ghi về điểm khởi chạy đã biên dịch, closure hoặc đích sẽ bị từ chối. Trình nạp dùng chung xác minh tất cả các tệp lưu trữ trong bản phát hành đã chọn, vì vậy một tạo tác anh em bị thiếu hoặc bị hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp đích thực thi {#match-the-execution-target}

Một gói lưu trữ ứng dụng đã kiểm tra chứa mã đã biên dịch, các phụ thuộc production,
các gói tùy chọn đã cài đặt và các gói peer đã phân giải. Hãy build gói với hệ điều hành,
kiến trúc, tệp nhị phân Node và libc đích. `omnitron release show <release>` và
**Releases → Built with** hiển thị đích này. Các manifest cũ hơn hiển thị *Target not
recorded*. Đầu ra JSON cũng bao gồm giá trị băm của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ chuyển đổi bootstrap của riêng nó. Quá trình cài đặt cục bộ và từ xa
đều giữ nguyên đồ thị phụ thuộc đã lưu trữ: byte gói, các gói peer,
các phụ thuộc tùy chọn và danh tính mô-đun vẫn là những thành phần đã được bản build chấp thuận.
Một owner được cập nhật độc lập sẽ cung cấp khả năng giám sát tiến trình và chính xác tệp thực thi
Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng.
Commit SDK của ứng dụng và commit của owner là các danh tính riêng biệt và có thể khác nhau.

Cả hai đường dẫn đều sử dụng cùng một cơ chế giải nén gói lưu trữ có giới hạn và xác minh bao đóng.
Trước khi thực thi, chúng xác minh giá trị băm và kích thước của gói lưu trữ, điểm khởi chạy đã biên dịch,
đồ thị gói riêng tư, toàn bộ payload, đích thực thi và các tùy chọn Node được phép. Quá trình phân phối đã kiểm tra
chạy ngoại tuyến, không cài đặt phụ thuộc hoặc liên kết lại đồ thị.
Bất kỳ sự không khớp nào cũng sẽ từ chối thao tác kèm theo nguyên nhân; hãy build lại cho đích bắt buộc
hoặc sửa lại đầu vào đã khai báo thay vì chỉnh sửa trực tiếp một gói lưu trữ đã cài đặt.

Tiếp nhận từ xa và phân phối đã kiểm tra sử dụng cùng một đầu dò owner gốc đã xác thực.
Nó xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime đã niêm phong và
giao thức thực thi thường trú riêng tư Netron phiên bản 1. Đầu dò đo lường đích bằng
tệp thực thi Node thực tế của owner, độc lập với bộ điều khiển và shell
đăng nhập SSH. Quá trình tiếp nhận so sánh nền tảng, kiến trúc, phiên bản Node, ABI gốc,
SHA-256 của tệp thực thi và libc với bên tạo ra từng artifact. Một commit framework
trùng khớp không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã chứng thực của nó;
owner cung cấp liên kết thực thi. ID của owner, PID và epoch của bộ điều khiển được
kiểm tra trước khi phân phối, đăng ký và khởi động.
Một giao thức không xác định, daemon bị ghép cặp hoặc quyền cấp đã thay đổi sẽ từ chối thao tác.
Các kiểm tra này bảo toàn các yêu cầu về vai trò và rào chắn bên nhận hiện có;
chúng không phải là một giao dịch xuyên suốt các nút. Một owner cũ hơn có thể chạy SDK
tương thích riêng của ứng dụng mà không cần nhận các năng lực biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với
giá trị được ghi trong gói lưu trữ. Không thể chứng thực các đường dẫn mô-đun, trình tải (loader)
và tệp tải trước (preload) bổ sung. Sau khi khởi động, owner xác minh điểm vào của ứng dụng, runtime và
cây tệp đã cài đặt. Biên nhận khởi chạy cho phép CLI và Console phân biệt lịch sử
phân phối với bản phát hành mà một tiến trình thực sự đang chạy.

### Diễn giải thao tác khởi động từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi riêng biệt. Nút tiếp nhận đã khởi động ứng dụng chưa? Bộ điều khiển có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng hoạt động của ứng dụng trước khi lặp lại thao tác khởi động.

**Có từ bản 0.4.16.** Bộ điều khiển có thể đọc thông tin chẩn đoán theo phạm vi của bên nhận sau khi mất phản hồi SSH. Nó phân biệt được kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi động một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn lưu lại trên nút tiếp nhận. [Mã triển khai](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Trong cùng bản sửa đổi mã nguồn đó, quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra chưa hoàn thành duy nhất là các thăm dò sức khỏe Docker đầu tiên. Nó kiểm tra lại đúng các danh tính container đó và toàn bộ kết quả cấp phát trước khi cài đặt ứng dụng. [Thay đổi cấp phát](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi bản checkout của nhà phát triển.
Bản phát hành đã chọn của nó xác định gói lưu trữ và manifest được dùng cho các lần khởi động trong tương lai.
Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc,
môi trường, vị trí dữ liệu và hạ tầng của stack. Một stack chưa từng chọn
bản phát hành sẽ tiếp tục khởi động từ cây làm việc (working tree) của nó.

Quá trình tiếp nhận so sánh các đầu vào mã nguồn của cấu hình với commit của bản phát hành.
Các lệnh import tương đối có thể trỏ tới cấu hình ngang cấp hoặc tệp dùng chung ở bất kỳ đâu trong
cùng repository; những tệp đó và các thư mục cấu hình đi kèm đều tham gia
vào quá trình kiểm tra. Cả liên kết tượng trưng (symbolic link) được sử dụng lẫn đích đã phân giải của nó đều tham gia:
việc chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte
hiện tại giống hệt nhau. Mọi liên kết được sử dụng đều phải được theo dõi, bao gồm cả các liên kết trong đường dẫn thư mục;
đích đã phân giải của nó phải nằm trong cùng repository và không thể là một đầu vào
mã nguồn bị bỏ qua (ignored). Các quy tắc tương tự áp dụng cho các liên kết được dùng bởi các tệp cấu hình đi kèm.
Các liên kết không được theo dõi hoặc thoát ra ngoài phạm vi, đích bị bỏ qua, mã được import bên ngoài repository
và mã nguồn bên trong Git submodule không có liên kết xác minh riêng đều bị từ chối tiếp nhận.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập
các tệp được kiểm tra. Các tệp runtime bị bỏ qua thông thường, chẳng hạn như các bí mật cục bộ của máy được
cấu hình đọc tường minh, vẫn là các đầu vào runtime mà byte của chúng không được xác minh
đối chiếu với commit của bản phát hành. Ngoại lệ này không làm cho mã được import bị bỏ qua hoặc
đích bị bỏ qua của một symlink đang dùng trở nên hợp lệ để tiếp nhận. Biên nhận mã nguồn không chứng thực mọi
tệp hoặc dịch vụ bên ngoài mà mã cấu hình đáng tin cậy có thể đọc.

1. Build bản phát hành của dự án cho đích thực thi cục bộ. Mỗi ứng dụng
   cần một điểm vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng
   bootstrap phải tự phân giải bộ chuyển đổi Titan và Omnitron tương thích của riêng chúng. Mặc định
   bootstrap được đóng gói là `dist/bootstrap.js`. Đặt `releaseEntry` của ứng dụng
   để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị xác minh các gói lưu trữ và đưa chúng vào thư mục tạm (stage) riêng tư.
   Nó có thể chạy trong khi stack đang phục vụ lưu lượng. Một lần chuẩn bị thành công có thể
   báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp
   đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn sử dụng mã trước đó.
   Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"`
   có nghĩa là bộ điều khiển cần các khai báo từ ứng viên cụ thể này trước khi
   có thể rà soát việc bảo toàn. Quản trị viên chạy
   `omnitron topology refresh <project> <stack> --release <release>` trong khi
   bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập theo từng ứng dụng.
   Kiểm tra lại quá trình tiếp nhận và chạy `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` để rà soát các tài nguyên thực tế trước khi
   lên lịch dừng. Một vị trí đặt yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các
   container khác của stack tiếp tục chạy, hãy rà soát
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó
   thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các ứng dụng,
   tắt tự động tiếp tục (automatic resume) và bảo toàn quyền sở hữu hạ tầng cũng như
   bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ
   `--keep-infrastructure` khi kế hoạch đã rà soát có bao gồm việc xóa container.
   Giữ lại bản phát hành hoặc cây làm việc trước đó để phục vụ khôi phục.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   mức độ sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo mã nguồn. Một lần khởi động
   thông thường tiếp theo, bao gồm cả khôi phục bộ điều khiển, sẽ chọn cùng một manifest. Các lần tải lại
   dự án bảo toàn mục nhập bản phát hành vật lý.

Bộ điều khiển lưu ID đã chọn và SHA-256 của manifest trong SQLite. Owner
giữ các ứng dụng ở trạng thái bị rào chắn trong khi định nghĩa của chúng thay đổi. Nếu owner bị mất
xác nhận trong quá trình chuyển đổi, hãy kiểm tra stack trước khi ban hành lệnh khởi động
tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn quá trình khởi chạy.

Trước khi kiểm thử khả năng khôi phục sự cố của bộ điều khiển, hãy kiểm tra xem
`execution.recovery.status` có phải là `ready` cho thế hệ mới hay không. Việc dừng hoặc
khởi động một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố xảy ra trước khi
có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của nó và
supervisor chờ đối soát. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để khôi phục về bản trước (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng
lệnh khởi động đó với ID bản phát hành trước đó. Nếu nguồn ban đầu là
cây làm việc, hãy dùng `omnitron stack start <project> <stack> --working-tree`.
Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các lượt di trú cơ sở dữ liệu, lượt ghi bên ngoài và
sự kiện đến trong thời gian ngừng hoạt động cần có kế hoạch tương thích và khôi phục
riêng. Việc khôi phục mã nguồn không khôi phục các dữ liệu đó.

Thao tác ghim cục bộ yêu cầu một owner thực thi độc lập đã kết nối trên macOS hoặc Linux
và giá trị băm của tệp thực thi Node được ghi nhận tại thời điểm build. Một phân bổ thuộc quyền sở hữu của bộ điều khiển khác
sẽ lấy bản phát hành của nó từ bộ điều khiển đó. Một gateway cục bộ phục vụ thư mục tĩnh
thuộc cây làm việc có thể thay đổi không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng
dựa vào script hoặc symlink bên ngoài gói lưu trữ phải đóng gói phụ thuộc đó
trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy áp dụng cùng quy trình chuẩn bị bản phát hành, dừng có xem xét và khởi động tường minh khi một stack cục bộ thêm hoặc gỡ bỏ ứng dụng. Một stack phát triển không ghim phiên bản cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận phát hành của Console sẽ hiển thị các bản đăng ký được giữ lại nào sắp bị thu hồi. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ lại cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm đầy đủ archive của producer cho bất kỳ ứng dụng nhập khẩu nào. Chỉ riêng mã băm script của một worker dùng chung không ghim được SDK mà nó import.
2. Xem xét và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và container khác của stack vẫn phải duy trì.
3. Khởi động tường minh bản phát hành mới. Owner xác minh chính xác các generation đã dừng, hủy bỏ các trình theo dõi mã nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và thu hồi các bản đăng ký nằm ngoài đồ thị đích. Sau đó nó tiếp nhận quá trình khởi động bình thường theo thứ tự phụ thuộc. Log, artifact và hạ tầng được bảo toàn.
4. Xác minh bản phát hành quan sát được và trạng thái hoạt động của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh lệnh khởi động đã chọn. Quá trình khôi phục nguội đọc cùng lựa chọn SQLite đó. Quá trình khởi động hệ thống và tự động tiếp tục không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để hoàn tác, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh bản phát hành trước đó. Các bản đăng ký đã bị thu hồi trước đây được tạo lại từ các artifact nguyên bản đã niêm phong đó. Một kế hoạch lỗi thời, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; chúng không được coi là một lần gỡ bỏ thành công.

Một stack phát triển riêng biệt khi đó có thể cung cấp HMR trong khi stack dịch vụ dùng chung vẫn giữ đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có xem xét đối với tất cả ứng dụng thuộc stack cũ đó. Điều này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và không khiến việc chuyển đổi toàn bộ stack trở nên an toàn nếu không xem xét các dịch vụ dùng chung bị ảnh hưởng.

### Chế độ phát triển và bản phát hành đã chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc đã đăng ký hoặc từ một bản phát hành đã chọn. Một máy chủ cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không đồng nghĩa rằng mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm đầu vào của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. `stack start --working-tree` thay đổi các lần khởi chạy sau cho tất cả các ứng dụng của nó và yêu cầu một lần dừng có xem xét đối với stack đó. `project reread` bảo toàn bản phát hành đã chọn. Hiện tại chưa có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã trên cây làm việc và mã bản phát hành. Không thay thế payload đã cài đặt hoặc định nghĩa lại riêng lẻ một mục owner để giả lập cơ chế này: làm vậy sẽ bỏ qua bước lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững trong khâu khởi động, đọc lại và chẩn đoán, cùng với một quá trình chuyển đổi owner giới hạn trong các ứng dụng được chọn. Nó phải bảo toàn danh tính các tiến trình khác, chịu được sự gián đoạn của controller và giữ lại nguồn trước đó để hoàn tác. Cho đến khi hợp đồng đó được triển khai và kiểm chứng đạt chuẩn, một stack chứa các dịch vụ khoa học hoặc sản xuất dùng chung không được phép chuyển sang chế độ phát triển chỉ để sửa lỗi giao diện.

### Sử dụng ứng dụng từ một dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được build độc lập. Bản phát hành producer phải tồn tại sẵn trong kho lưu trữ bản phát hành của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console cũng hiển thị cùng mã băm này tại mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các gate của producer, kích thước và mã băm của archive, điểm đầu vào đóng băng, nguồn gói và đích thực thi. Một archive cũ không có các bản ghi đó sẽ không thể được nhập khẩu. Bí danh phía consumer chỉ thay đổi tên ứng dụng trong stack của nó; nó không build lại archive hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer cùng archive của nó, nhờ vậy nó vẫn tự hoàn chỉnh ngay cả khi bản phát hành producer độc lập bị xóa khỏi kho lưu trữ về sau. Các lần nhập khẩu lồng nhau vẫn bảo toàn mọi tham chiếu producer và kết quả gate độc lập của từng bên.

Trong **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem kho lưu trữ và commit của producer, commit SDK, đích thực thi và chuỗi manifest. Đầu ra văn bản và JSON trên CLI hiển thị cùng thông tin nguồn gốc theo từng ứng dụng này. Các trường nguồn ở cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các đầu vào build đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng nhập khẩu hiện sử dụng cơ chế cài đặt bản phát hành **cục bộ** đã xác minh. Hãy chuẩn bị và chọn bản phát hành consumer như mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong archive. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một `cwd` tường minh có thể trỏ đến dữ liệu khả biến bên ngoài, nhưng không được đưa mã runtime hay phụ thuộc từ bản checkout phát triển trở lại. Một mục `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hay bật trình theo dõi.

Bước chuẩn bị xác minh mã nguồn mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết vẫn chưa được biết cho đến khi khai báo của nó khả dụng thông qua vòng đời ứng dụng thông thường; một bản nhập khẩu chưa được phân giải sẽ được báo cáo tường minh. Khi thay thế một bản phát hành đã chọn, các bước kiểm tra di trú sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu nguồn gốc xuất xứ trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa đối với một ứng dụng nhập khẩu sẽ bị từ chối trước khi thay đổi phần cấp phát hoặc đăng ký. Nó đòi hỏi các khai báo triển khai do producer thu thập sẵn và một owner từ xa tương thích; việc nhập khẩu cục bộ không cấp các năng lực đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh nhưng không báo cáo biên nhận khởi chạy. Bản phát hành đã chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn artifact của bản phát hành vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ như gateway cần các tệp được đóng gói trong một artifact ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không cần khởi động tiến trình web nào. Trình build bản phát hành sẽ bao gồm artifact được tham chiếu, kiểm tra khai báo gắn kết và ghi nhận mọi chương trình migration đã khai báo. Việc build bản phát hành consumer đầu tiên không yêu cầu stack phải đang chạy hay có sẵn bản cài đặt consumer nào.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron xác minh payload đã cài đặt và gắn thư mục của nó ở chế độ chỉ đọc tại `target`. Phần chẩn đoán stack trong CLI và Console sẽ nêu rõ tên ứng dụng, dịch vụ và đích vẫn đang chờ được chọn. Cấu trúc liên kết có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm đầu vào công khai `@omnitron-dev/omnitron/runtime` để liên kết đầu ra bền vững của nó với các byte đã được tiếp nhận cho lần khởi chạy. Quy trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider khởi tạo. Điều này không làm Titan phát sinh phụ thuộc vào Omnitron.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm đầu vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn cho phép khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo nguồn gốc xuất xứ chưa xác định hoặc từ chối thao tác yêu cầu thông tin đó. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Các lỗi này không bao giờ chuyển thành ngữ cảnh không khả dụng. Các tiến trình con bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã được kiểm tra đó. Chế độ phát triển trên cây làm việc vẫn giữ đường dẫn nạp thông thường.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact nhập khẩu giữ lại bản phát hành, manifest, archive, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng biệt bản phát hành đã chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành đã chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm lẫn thành các bản triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu.
Các bản nhập khẩu từ xa vẫn chịu sự ràng buộc của các giới hạn triển khai đã mô tả ở trên.

`ownerAttestation` được đặt tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy từ process owner hay cơ chế xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn chưa được báo cáo. SDK ứng dụng không thể bổ sung các năng lực owner không được hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu xử lý. Hàm này xác minh chính điểm đầu vào thực tế của script; biến môi trường, Git HEAD của bản checkout mã nguồn hay phiên bản gói không thể thay thế cho việc này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hay tiến trình. Việc phân tích cú pháp xác thực sáu trường danh tính; nó không tiếp nhận một artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một trình thu thập dữ liệu, hãy commit một phiên tiếp nhận kèm theo ngữ cảnh này trước khi mở luồng bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý phía sau. Không gắn nhãn lại các dòng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime của trình tổng hợp hiện tại. Hãy giữ nguyên trạng thái vắng mặt bằng chứng lịch sử một cách tường minh.

### Đóng gói bản phát hành đặc thù cho dự án {#package-a-project-specific-release}

Sử dụng điểm đầu vào không giao diện `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest đã ký riêng hoặc các artifact native. Đưa các tệp đã được phê duyệt vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi archive cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền giúp bảo vệ bản phát hành hiện có khi hai trình build hoàn tất cùng lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án đó. Commit dự án được chọn sẽ quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer.
  Controller sẽ phân giải cấu hình registry của dự án, đối chiếu các tệp archive gốc
  với mã băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng và kiểm
  tra các tệp gói đã cài đặt. Không cần có bản checkout Omnitron nằm cùng cấp.
  Các tệp archive phải chứa đầy đủ `gitHead`; các gói cũ hơn thiếu bằng chứng đó
  sẽ không thể xác định commit framework của chúng. Thông tin xác thực registry
  thuộc về cấu hình của trình quản lý gói, không nằm trong release manifest.
- **Archive framework được commit sẵn.** Một workspace có thể ghim các tệp
  tarball framework cục bộ vào Git. Hãy cung cấp chính xác commit nguồn bằng
  `--omni-commit <sha>`. Trình build bản phát hành sẽ build độc lập commit đó từ
  nguồn đã chọn, so sánh nội dung gói với các tệp archive, kiểm tra mã băm SHA-512
  trong lockfile và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà
  cung cấp lưu trữ hay tên nhánh cụ thể nào. Một manifest do dự án sử dụng tự viết
  ra không thể tự mình chứng minh nguồn gốc của gói.
- **Checkout được liên kết.** Để phát triển framework, hãy trỏ các liên kết
  workspace tới một bản checkout Omnitron duy nhất. Controller sẽ build các gói
  được liên kết từ bản clone sạch của nó. Việc trộn lẫn các gói framework được
  liên kết và từ registry sẽ làm quá trình build thất bại.

### Đọc kết quả build {#read-the-build-result}

Việc có một manifest được lưu lại chỉ có nghĩa là quá trình đóng gói đã hoàn tất;
điều đó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và
Console diễn giải cùng một kết quả gate và artifact đã được ghi nhận.
`release build` chỉ thoát với mã **0** khi mọi kiểm tra được ghi nhận đều đạt và
không có artifact nào thất bại, mã **1** khi có kiểm tra hoặc artifact thất bại,
và mã **2** khi các kiểm tra bị thiếu hoặc chưa hoàn tất (bao gồm `--skip-gates`,
hết thời gian chờ và các kiểm tra bị hủy ngang). Lỗi thất bại được ưu tiên cao hơn
các kiểm tra chưa hoàn tất. Các tín hiệu và ngoại lệ build xảy ra sớm hơn vẫn
giữ nguyên mã thoát khác 0 thông thường của chúng.

Console đánh dấu một bản build không thành công là thất bại, hiển thị lý do cụ thể
từ gate hoặc artifact, đồng thời lưu lại release ID, manifest, nhật ký và từng
kết quả riêng lẻ để chẩn đoán. Các kiểm tra build thành công không đồng nghĩa với
việc được phép triển khai: các bước xét duyệt về đích đến, nguồn, runtime, vai trò
và vòng đời vẫn sẽ chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git
thay vì API của nhà cung cấp dịch vụ lưu trữ để kiểm tra lịch sử mã nguồn. GitHub,
GitLab, máy chủ riêng, bản sao lưu (mirror) và kho lưu trữ cục bộ đều tuân theo
cùng một giao ước. Kho lưu trữ của gói chính thức chỉ là giá trị mặc định được
cung cấp qua siêu dữ liệu của gói đó, không phải yêu cầu bắt buộc của nền tảng.

Lưu các giá trị mặc định của dự án bên cạnh các release gate hiện có trong tệp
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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ dạng
`refs/heads/...` yêu cầu commit chính xác phải thuộc về nhánh đó; một giá trị
đầy đủ dạng `refs/tags/...` yêu cầu commit phải khớp với thẻ tag đó. Việc bỏ trống
`ref` không ngầm hiểu là `main`. Cấu hình được đọc từ commit dự án đã chọn. Thứ tự
ưu tiên lựa chọn diễn ra theo một trình tự duy nhất: cấu hình ghi đè cho lần build,
`omnitron.framework` đã commit, sau đó đến siêu dữ liệu kho lưu trữ của gói
framework đã khóa trong lockfile. Các gói cũ không có siêu dữ liệu kho lưu trữ sẽ
dùng kho lưu trữ được khai báo của gói builder. Môi trường phát triển liên kết sử
dụng bản checkout được liên kết của nó trừ khi một nguồn tường minh được chọn.
Cấu hình tường minh không hợp lệ sẽ báo lỗi thất bại thay vì âm thầm chọn một
nguồn khác.

Một cấu hình ghi đè có chủ đích cho từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất
kỳ giá trị ghi đè biến môi trường không rỗng nào đều yêu cầu một phiên quản trị
viên hiện hành và một ý định kiểm toán bền vững trước khi quá trình build bắt đầu.
Các script mã nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình
thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của controller.
Bản ghi kiểm toán chỉ lưu tên các biến môi trường, không bao giờ lưu giá trị của
chúng. Một đối tượng môi trường rỗng không được xem là ghi đè. Người vận hành vẫn
có thể build các dự án đã đăng ký bằng các thiết lập nguồn đã commit và môi trường
hiện tại của controller. CLI cục bộ hoạt động với quyền truy cập hiện có của người
dùng hệ điều hành gọi lệnh; việc kiểm tra tính hợp lệ của môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể kiểm tra tính hợp lệ cho cùng một yêu
cầu bằng hàm thuần `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`.
Hàm này trả về giao ước `FrameworkSource` và từ chối các trường không xác định,
các ref mơ hồ cũng như thông tin xác thực; nó không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự dưới mục **SDK source**.
Các bản build thông thường không cần điền thêm trường nào. CLI và Console báo cáo
kho lưu trữ, ref và commit chính xác đã chọn trong tiến trình build. Các giá trị
ghi đè được ghi lại cùng với yêu cầu build, và manifest kết quả sẽ lưu giữ kho lưu
trữ đã phân giải, commit chính xác cùng bất kỳ ref bắt buộc nào. Console vô hiệu
hóa tùy chọn ghi đè nếu không có quyền quản trị viên hiện hành hoặc khi một controller
cũ hơn không báo cáo hỗ trợ; những controller đó vẫn giữ nguyên hành vi chọn nguồn
trước đây của chúng. Thông tin xác thực phải nằm trong SSH agent hoặc credential
helper của Git; các URL chứa mật khẩu hoặc token HTTP sẽ bị từ chối trước khi ghi
nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng chính cấu hình, cơ chế xác thực và HTTP
client của pnpm. Workspace sạch được chọn sẽ cung cấp `pnpm-workspace.yaml` và
`.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm các lệnh
`tokenHelper` chỉ dành cho người dùng. Các registry theo scope, tùy chọn TLS và
proxy tuân theo cùng thứ tự ưu tiên như quá trình cài đặt đóng băng (frozen install).
Việc xác minh bản tải xuống không bao giờ thực thi các hook vòng đời của gói hay
`.pnpmfile`. Dữ liệu nén gốc (theo từng byte) phải khớp với mã SHA-512 đã commit
trước khi nội dung của chúng có thể xác lập danh tính gói.

Hãy chạy controller trong một môi trường thông thường không có các chuyển hướng
kho lưu trữ/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình
xác minh nguồn từ chối các biến ghi đè này vì chúng có thể làm thay đổi kho lưu trữ
được kiểm tra. Trình thực thi phát hành kế thừa các khóa môi trường xung quanh.
Một yêu cầu registry nội bộ đòi hỏi phải xóa bớt một khóa sẽ bị từ chối trước khi
khởi chạy worker; một môi trường bị cắt bớt một phần không được xem là một môi
trường tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký sẽ cung cấp commit được chọn của nó;
không nhất thiết phải kết nối được tới dịch vụ lưu trữ dự án để clone các đầu vào
cục bộ đó. Hãy chỉ định tường minh một kho lưu trữ SDK cục bộ khi commit của nó
chỉ có sẵn trên máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản clone sạch, thực hiện cài đặt đóng băng và chạy các
gate đã khai báo, cũng như xác minh nội dung archive. Bắt buộc phải có sẵn các
gói phụ thuộc đã chuẩn bị trước hoặc một registry có thể truy cập được; việc chọn
Git cục bộ không làm cho các gói bị thiếu tự động xuất hiện. Để build hoàn toàn
ngoại tuyến, hãy chuẩn bị trước các gói phụ thuộc đó và mọi dữ liệu mẫu (fixture)
cho gate.

Trạng thái công bố mã nguồn là một quan sát tách biệt tại thời điểm build. Một kho
lưu trữ cục bộ vẫn có thể là đầu vào build hợp lệ ngay cả khi chưa được đẩy lên
kho lưu trữ từ xa. Lỗi mạng hoặc không truy xuất được phả hệ commit là trạng thái
**chưa được xác minh**, chứ không phải bằng chứng cho thấy commit chưa được công bố.
Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để xác nhận việc công bố.
Chính sách `release.requireOnRemote` của stack sẽ quyết định liệu việc xác nhận
công bố lên kho lưu trữ từ xa có bắt buộc cho quá trình triển khai hay không. Khi
bỏ trống hoặc đặt là `false`, việc công bố không phải là điều kiện tiên quyết; bản
phát hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được
thực thi nghiêm ngặt, kể cả đối với các producer được nhập vào. Việc ghi đè nguồn
không bỏ qua các gate, kiểm tra checksum hay chính sách đó. Các trạng thái này
không bao giờ chỉ ra ứng dụng đang chạy ở đâu. Việc sử dụng ngoại tuyến cũng đòi
hỏi các nguồn đã chọn, gói phụ thuộc và các gate đã khai báo đều phải có sẵn
trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show`
cho biết nguồn framework và số lượng gói. Dùng `--json` trên CLI để kiểm tra các
phiên bản npm và mã băm toàn vẹn đã được ghi nhận. Trên một stack từ xa, một bản
phát hành từ registry yêu cầu một execution owner đã được xác minh và mục tiêu Node
tương thích. SDK của ứng dụng vẫn là đúng đồ thị gói đã đóng gói được producer xác
định; nó không nhất thiết phải dùng chung commit SDK với owner. Chỉ riêng việc nâng
cấp backend có thể để lại một owner cũ hơn tiếp tục quản lý các ứng dụng.

Bước xét duyệt bản phát hành thu thập bằng chứng gốc thông qua cùng thông tin xác
thực SSH đã đăng ký, bước xác minh máy chủ và điểm cuối Netron riêng tư giống như
khi cài đặt. Nó không suy diễn tính tương thích từ phiên bản daemon công khai hay
đòi hỏi ứng dụng phải dùng SDK của controller. Đầu dò managed-owner từ xa hiện tại
hỗ trợ các bản cài đặt systemd trên Linux; bản cài đặt cục bộ sẽ xác minh owner
thường trú và tệp thực thi gốc trên máy cục bộ. Việc thay đổi owner hoặc quyền cấp
của controller sẽ làm bằng chứng mất hiệu lực. Một owner không khả dụng, mục tiêu
chưa hoàn thiện hoặc daemon bị ghép nối chặt sẽ dẫn đến việc bị từ chối trước bất
kỳ quá trình di chuyển dữ liệu hay khởi động lại ứng dụng nào. Hãy khắc phục tình
trạng được nêu và lặp lại bước kiểm tra bản phát hành; việc thay đổi dấu thời gian
build không tạo nên tính tương thích.

Ghim `--project-commit` để tái tạo lại một bản build. Đối với các nguồn được liên
kết, `--omni-commit` dùng để chọn một bản sửa đổi. Đối với các gói từ registry, cờ
này kiểm tra chính xác commit đã được ghim sẵn trong các tệp archive của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tài nguyên tĩnh cho môi trường gateway của stack đó.
Quá trình triển khai giữ lại các thư mục build đang được mount bởi các gateway
đang chạy và đã dừng, bao gồm cả các gateway cũ hơn mount trực tiếp một bản build.
Một liên kết `current-<project>-<stack>` bị thiếu không trỏ sang một bản build
khác: điểm mount ban đầu vẫn được bảo vệ khỏi quá trình dọn dẹp theo chính sách
lưu giữ. Các thẻ trình duyệt đang mở vẫn duy trì quyền truy cập vào các tài nguyên
có tên băm theo nội dung của chúng khi một bản build mới hơn được phát hành.

`--keep-source` giữ lại các bản clone dùng để build sau khi hoàn thành thành công.
`--skip-gates` ghi nhận các gate là chưa chạy; tùy chọn này không tạo ra một bản
phát hành đã xác minh phù hợp cho một stack yêu cầu các gate đó.

Để chạy các kiểm tra hiện có của workspace dưới dạng release gate, hãy khai báo
tên script của chúng trong tệp `package.json` của workspace. Ví dụ, đặt
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` khi cả hai script đều
tồn tại. Từng script sẽ chạy tuần tự qua `pnpm run`. Một script bị lỗi hoặc bị
ngắt sẽ khiến mọi gate phía sau bị đánh dấu là `not-run`. Chỉ sử dụng một định
nghĩa gate cho mỗi workspace. Một dự án cung cấp cả danh sách này lẫn
`scripts/gates.mjs` sẽ không vượt qua bước kiểm tra hợp lệ.

Hãy đọc kết quả gate và danh sách artifact trước khi triển khai. Manifest mô tả
những gì đã được build; nhật ký kiểm toán của daemon mô tả bản phát hành nào mà
một stack đã tiếp nhận.

## Hiểu những gì đã được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một bản phát hành (release) là một bản build được lưu trữ có thể được triển khai lên nhiều stack; việc build hoặc tải xuống bản phát hành đó không khởi động bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều được xác lập |
| --- | --- |
| Release manifest | Các commit mã nguồn, cổng kiểm tra build (build gates) và các artifact được đóng gói |
| Danh mục stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi kiểm toán `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì các probe đã đo đạc, trên stack nào và vào thời điểm nào |
| Ảnh chụp xuất bản Git | Kết quả xuất bản mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Bản phát hành** (**Releases**). **Trạng thái triển khai** (**Deployment state**) liệt kê các stack của dự án, vị trí đặt (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong phần chi tiết bản phát hành và chi tiết stack. Các liên kết stack và bản phát hành kết nối những chế độ xem này với nhau. Danh sách artifact tính dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn; đây không phải là số lượng các bản triển khai đang hoạt động. **Tải máy chủ cao** (**High host load**) ghi nhận mức tải trung bình trong năm phút của máy chủ build vượt quá số lõi CPU khi các kiểm tra hoàn tất; kết quả của các cổng kiểm tra vẫn tách biệt.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình trong đó chỉ có stack từ xa đang chạy. Một bản phát hành lịch sử nằm cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build ấy sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh: release ID, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời gian xác minh đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Đã xác minh bản phát hành khởi chạy** (**Launch release verified**) khi mọi ứng dụng đang chạy được quan sát đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và bản phát hành lẫn lộn đều được hiển thị rõ ràng. Biên nhận xác định artifact được chấp nhận tại thời điểm khởi chạy; nó không liên tục kiểm tra mã đã được nạp vào bộ nhớ. Không bao giờ suy luận danh tính khởi chạy từ bản ghi kiểm toán gần nhất, tên thư mục hoặc dấu hiệu build-cache. Một node không thể truy cập hoặc yêu cầu danh mục thất bại vẫn ở trạng thái không xác định, chứ không phải đã dừng hoặc trống. Biên nhận khởi chạy tin tưởng node, process owner và hệ thống tệp cục bộ của nó; chúng không phải là các chứng thực từ xa có chữ ký số để chống lại máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` của biên nhận. Trình đọc dùng chung yêu cầu các giá trị này phải khớp nhau khi owner cung cấp một generation. Cơ chế này áp dụng cho các thread worker, process pool và các ứng dụng chỉ có worker không có một PID chính duy nhất; `pid: null` không có nghĩa là một ứng dụng như vậy đã dừng. Việc thay thế tiến trình con sẽ làm mất hiệu lực biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, việc thay thế tự động sẽ lặp lại quá trình xác minh tệp thực thi gốc và môi trường loader trước khi sinh tiến trình mới (spawn). Khi tập thành viên đã ổn định, owner kiểm tra lại bản phát hành đã cài đặt và chỉ xác nhận đúng các tiến trình con của supervisor và các pool worker còn sống được quan sát xuyên suốt lần kiểm tra đó. Một tệp bị thay đổi, kiểm tra chấp nhận thất bại, thiếu worker hoặc thao tác dừng đồng thời sẽ giữ nguyên lý do là **chưa được báo cáo** (**unreported**) một cách rõ ràng. Do đó, việc tái chế worker thông thường có thể lấy lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước (resize) hoàn thành một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng (readiness) và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bằng một PID dương. Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **chưa được báo cáo** (**unreported**) cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi bản sao (replica) vật lý mang generation và biên nhận riêng của nó; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm bản phát hành hiện tại chưa được báo cáo hoặc lịch sử/danh mục không khả dụng; `1` có nghĩa là lệnh thất bại. Đầu ra JSON tách biệt `inventory`, `history` và `runningRelease` cho từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Kiểm tra tệp đã cài đặt** (**Inspect installed files**) trên hàng Trạng thái triển khai của stack, hoặc `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem (viewer); nó không bao giờ chạy trong lúc thăm dò trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lượt đọc của mình với các quan sát owner mới nhất về tiến trình, thời điểm khởi động và điểm vào (entry point), sau đó tính hàm băm cho các gói lưu trữ (archive) còn giữ lại và bootstrap hiện tại. Controller đối chiếu SHA-256 của archive **và số byte** với mọi manifest dự án khớp.

Kết quả tách biệt bản phát hành nền được lưu giữ khỏi các chỉnh sửa đã cài đặt. Một bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng thái **đã chỉnh sửa** (**modified**). Các artifact được tái sử dụng có thể khớp với nhiều bản phát hành: tất cả các ứng viên vẫn hiển thị ở trạng thái mơ hồ. Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các archive bị thiếu, node backend không được hỗ trợ, build stamp không khả dụng, lỗi catalog và các thay đổi xảy ra trong lúc kiểm tra đều được hiển thị rõ ràng, thay vì trở thành một kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các chỉnh sửa, sự mơ hồ hoặc kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra có giới hạn: một lần quét cho mỗi node, tối đa 32 handle ứng dụng, tám archive cho mỗi bản cài đặt, 512 MiB cho mỗi archive và 2 GiB dữ liệu archive đầu vào cho mỗi node. Các tiến trình con xử lý archive có thời hạn mười giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do giới hạn thời gian. Các bản cài đặt lớn hơn hoặc thiếu mã nguồn đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hoặc nội dung archive nào được chấp nhận từ phía người xem.

Nhãn trung tính **Lịch sử: test** (**History: test**) có nghĩa là một lần triển khai đã được ghi nhận. **Git: đã ghi nhận xuất bản** (**Git: publication recorded**) có nghĩa là manifest đã ghi nhận kết quả xuất bản mã nguồn dương tính. **Git: mã nguồn chưa xuất bản** (**Git: unpublished source**) có nghĩa là nó đã ghi nhận kết quả âm tính, bao gồm cả nguồn cục bộ được khai báo rõ ràng. **Git: chưa xác minh** (**Git: unverified**) có nghĩa là trình build không thể xác lập việc xuất bản. Các nhãn này mô tả bằng chứng về mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên artifact-store hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới sẽ truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các remote ref được lưu trong bộ nhớ đệm không thể xác lập việc xuất bản. Các manifest cũ hơn vẫn giữ lại quan sát theo dõi từ xa yếu hơn do trình build của chúng tạo ra; việc nâng cấp Console không làm tăng độ mạnh hay viết lại các biên nhận đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để một lần nâng cấp không âm thầm làm mất hiệu lực các bản phát hành đã ghim hoặc thao tác rollback.

Các cấu hình được nhập (import) giữ nguyên runtime namespace của chúng. Trạng thái triển khai kết nối namespace đó với project/stack chuẩn tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn được thể hiện rõ là trạng thái không chắc chắn; không cần đăng ký thêm dự án nào.

Điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` export `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi động, dừng hoặc triển khai bất cứ gì.

## Danh tính phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp hook pnpm được quản lý. Các override tương đối dạng `file:` và `link:` được phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các phụ thuộc bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các gói lưu trữ đã commit.

Gói cục bộ (local bundle) mang theo các gói workspace và các override gói lưu trữ `file:` cục bộ. Nó yêu cầu pnpm cung cấp các override có hiệu lực, xác thực tên gói của từng archive, rồi ghi phiên bản và SHA-256 của nó vào `BUNDLE.json`. Đích đến sẽ cài đặt đúng những byte đó. Một archive bị thiếu hoặc nằm ngoài workspace nguồn của nó sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại trước khi hoàn tất gói; việc thay đổi một archive trong quá trình đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và các lockfile cũng tham gia vào bộ nhớ đệm build của ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn sử dụng cùng override như các thành phần tiêu thụ bắc cầu. Các override phiên bản trên registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt tại đích; cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ override archive cục bộ của nó, và xác minh một lần cài đặt sạch trước khi triển khai.

### Xác minh một phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy so sánh từng phiên bản chính xác với SHA-512 đã lưu của bên xuất bản. Một lượt tải lên đã được chấp nhận, một thẻ phân phối (distribution tag) và một tarball có thể tải xuống có thể hiển thị ở những thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một bộ nhớ đệm mới để dùng đúng chỉ mục như một lượt cài đặt. Nếu thao tác đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh SHA-512 của các byte đã tải xuống với cả giá trị toàn vẹn trên registry và biên nhận chuẩn bị. Khi toàn bộ lô khớp nhau, hãy cập nhật các manifest và lockfile cùng lúc. Giới hạn mọi ngoại lệ về tuổi tối thiểu của bản phát hành vào đúng một phiên bản gói cụ thể đã được xác minh. Chạy hai bản build từ hai bản checkout sạch riêng biệt với cùng tệp thực thi Node, phiên bản pnpm và đích build. So sánh runtime, các archive ứng dụng và tài nguyên tĩnh, sau đó kiểm thử khả năng chấp nhận (admission) của các archive thu được đối với runtime đích. Các bản đăng ký phát hành đang chạy vẫn tiếp tục tham chiếu đến các giá trị băm gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Triển khai** (**Deployments**) trong workspace của dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi động stack từ xa gán một operation ID duy nhất cho việc cấp phát và phân phối trên các node của nó. Mở rộng **Chi tiết truyền tải** (**Transfer details**) để sao chép ID đó, dấu thời gian hoặc bản phát hành đã chọn. Hai stack dùng chung một máy chủ và một tên ứng dụng vẫn có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace; Console giữ các báo cáo đó phía sau một tùy chọn điều khiển tường minh. Sử dụng **Kiểm toán** (**Audit**) cho các lần khởi động đã được ghi nhận và **Bản phát hành** (**Releases**) để xem bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một bản checkout Omnitron ngang hàng. Trình build bản phát hành tái tạo bố cục tương đối đó bằng các bản clone sạch từ những commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng cơ chế xác thực thông qua điểm vào chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối nhiều thư mục gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra rằng các liên kết đã cài đặt và các package manifest đều tồn tại. Các phụ thuộc đã xuất bản không cần bố cục checkout ngang hàng. Không thay thế bước xác thực này bằng số lượng liên kết được phép: việc thêm một mô-đun framework không làm thay đổi tính tái tạo của một bố cục.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Bản chứng thực (attestation) ghi lại những gì các probe đã đo lường về một bản phát hành trên một stack được chỉ định. Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động bình thường.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị các probe của chính bản phát hành trên node của stack và chạy chúng theo hợp đồng thuê triển khai (deployment lease) của bản phát hành đó. Dự án tự cung cấp phần triển khai probe của mình. Daemon ghi lại các kết quả và nguồn gốc của mã nguồn probe.

Hoặc để gửi một kết quả đã thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra tính mới của bản chứng thực so với lịch sử triển khai. Một lỗi probe đã được ghi nhận vẫn giữ nguyên là lỗi; việc lưu trữ kết quả không biến nó thành một cổng đạt chuẩn (passing gate).

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và giữ thông tin xác thực của nó trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull kiểm tra bản phát hành nhận được trước khi cung cấp nó ở cục bộ. `--root <dir>` thay đổi thư mục gốc phát hành cục bộ. `push --repair` ghi đè lại các đối tượng khi phát hiện kho lưu trữ bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên một build node {#private-s3-on-a-build-node}

Một bucket S3 có thể phục vụ các builder trên nhiều máy khác nhau. Hãy dùng endpoint HTTPS của nó khi các builder có thể truy cập trực tiếp. Đối với dịch vụ MinIO gắn vào loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một tuyến SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các tác vụ build và Console đều sử dụng cùng một cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Giữ trạng thái tắt đối với phiên shell, agent forwarding, PTY và remote forwarding. Khóa riêng tư đã mã hóa có thể trỏ tới một mục vault trong `ssh.passphrase`. Trước khi bật tuyến đường này, hãy xác minh dấu vân tay máy chủ SSH thông qua quá trình đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Hãy giới hạn phạm vi của tài khoản ghi (writer) vào các đối tượng của dự án tương ứng và chỉ cấp cho tài khoản đọc (reader) quyền tối thiểu cần thiết để tải các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đã được cấu hình. Việc kiểm tra này đọc từ cấu hình. Hãy xác nhận khả năng truyền tải thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo nó về trên một máy chủ khác và đối chiếu mã SHA-256 của chỉ mục (index). Một tuyến SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên những máy khác nhau trỏ tới các dịch vụ riêng biệt trừ khi tuyến đường đã được cấu hình. Hãy nâng cấp tất cả các client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi chỉ mục định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và cấp thông tin xác thực chỉ đọc cho các bên tiêu thụ. Cấp cho các bên ghi quyền PUT có điều kiện và GET trên các đối tượng thuộc dự án của họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc thực tế. Tài khoản đọc phải thất bại khi ghi, một builder phải thất bại khi ghi vào tiền tố của dự án khác, và yêu cầu GET ẩn danh đối với một chỉ mục đã biết phải thất bại. Đối chiếu giá trị băm (digest) thực tế của chỉ mục và các byte tệp lưu trữ sau khi pull trên mỗi máy chủ tham gia cũng như sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể cấu hình `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Hãy tắt chuyển tiếp Unix-socket và chuyển tiếp ngược, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho từng node và đảm bảo tài khoản có quyền đọc các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` đang có hiệu lực và thử nghiệm với cả một đích được phép lẫn một đích bị từ chối. Giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Hãy kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với thao tác ghi có điều kiện. Image MinIO Community được lưu trữ từ tháng 9 năm 2025 chấp nhận các lượt ghi unsigned-trailer giả mạo trong những điều kiện được nêu trong khuyến cáo của nhà cung cấp. Một bucket bị cô lập và mạng riêng tư không thay thế việc xác minh chữ ký yêu cầu. [Khuyến cáo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune sẽ báo cáo những gì nó dự định xóa. Thao tác dọn dẹp được áp dụng sẽ bảo vệ các bản phát hành được nêu tên trong những bản ghi triển khai mới nhất. Nếu lịch sử đó không khả dụng hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp thông thường sẽ từ chối thực hiện. Cơ chế bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact khôi phục và điều tra các lần triển khai ngoài luồng (out-of-band) trước khi xóa.

Việc giữ lại một artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó vẫn phải tương thích với schema hiện tại. Xem [Mức độ sẵn sàng sản xuất](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và công cụ tài khoản thuộc về kho lưu trữ của ứng dụng. Omnitron cung cấp lớp truyền tải node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Không gian tên (namespace) được lấy từ tên dự án đã đăng ký, viết hoa toàn bộ và thay thế các dấu câu bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án có tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó sử dụng một tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư đóng vai trò làm môi trường kiểm thử tích hợp mà không đưa danh tính của nó vào làm một phần của framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là một điểm đầu vào dành cho server/CLI: hãy giữ nó tách khỏi các bundle trình duyệt và để daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. Các pipeline CLI và Console thông thường vẫn là giao diện chính để chạy và theo dõi các đợt triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị xong một bản build. Để biết liệu nó có thực sự kích hoạt ứng dụng dự kiến hay không, hãy kiểm tra riêng biệt mục tiêu đã lưu và biên nhận thực thi. Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi sau.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải tuyến đường dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện không có lần thử lại hoặc phụ thuộc. Mục tiêu ràng buộc dự án, stack, ID node, commit của người vận hành, phiên bản sửa đổi (revision) và giá trị băm của artifact. Node phải khớp với bước đó. |
| Đây có phải là yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh các ID lần chạy và Pipeline, phiên bản sửa đổi định nghĩa kỳ vọng, mục tiêu và mã băm rà soát tùy chọn. Một lần chạy có tham số hóa không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu thành công cho cả lần chạy và bước Xec đơn lẻ đó, mã thoát bằng không và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi (scoped discovery). Nó loại bỏ các hàng không liên quan từ các controller cũ hơn vốn bỏ qua phạm vi. Một tuyến đường đã lưu không cấp bất kỳ thẩm quyền nào. Để biết trạng thái tiến trình hiện tại, hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact của controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra các commit, cổng kiểm tra và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách giữ lại |

Sử dụng `--help` trên một lệnh để xem đầy đủ tập hợp tùy chọn của nó.

## Chuẩn bị mà không làm ảnh hưởng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng được định danh theo
phiên bản gói và digest của artifact. Việc cài đặt lại một phiên bản gói không xóa
thư mục hiện đang chạy. Lỗi truyền tải, lỗi xác thực tệp lưu trữ hoặc lỗi kiểm tra mục tiêu
sẽ giữ nguyên các tệp ứng dụng hiện có. Các bản phát hành đã kiểm định không bao giờ cài đặt
gói ngay khi tiếp nhận. Đường dẫn gói phát triển kế thừa được chỉ định tường minh có các bước kiểm tra
cài đặt và engine riêng biệt; đó không phải là phương án dự phòng cho một bản phát hành đã kiểm định bị từ chối.

Biên lai cài đặt ghi lại SDK ứng dụng và payload nguyên vẹn,
danh tính bên tạo và bên tiêu thụ, mục tiêu thực thi chính xác cùng liên kết chủ sở hữu
vật lý. Việc tái sử dụng biên lai của chủ sở hữu khác bị từ chối ngay cả khi các byte SDK của nó
trùng khớp. Bước chuẩn bị không thực thi đánh giá mô-đun ứng dụng. Một mục đã cài đặt
phải vượt qua bước kiểm tra biên lai trước khi thực hiện kiểm tra nội tại khi khởi động hoặc chạy script;
một biên lai bị thiếu hoặc bị chỉnh sửa không thể âm thầm biến nó thành ứng dụng phát triển.

Trên mỗi node, tất cả các artifact được chọn phải cài đặt và migrate thành công trước khi xuất bản các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, không có ứng viên nào trên node đó được kích hoạt. Các bước migrate thành công trước đó có thể đã được commit: đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Việc xuất bản sẽ giữ nguyên định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp host tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử. Một ảnh chụp đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi xuất bản/đăng ký thất bại. Một đợt xuất bản nhiều tệp có thể bị gián đoạn; bước kiểm tra tiền điều kiện nâng cấp host sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được rollback; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Build trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ ở bản sửa đổi A trong khi
nhánh đã xuất bản của nó sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`,
hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một chính sách
riêng tư tách biệt. Đối tượng này nhận đúng ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ của nó và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác bắt nguồn từ A. Ref theo dõi từ xa cục bộ và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | Chuỗi SHA-256 chữ thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành sẽ build một ảnh chụp sạch từ tracking ref đã được xác minh, giữ nguyên
bản checkout đã đăng ký và các gói phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai
bản sửa đổi hoặc remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên
chính sách đó cho các bước xem xét, chuẩn bị, kích hoạt và đối soát sau khi mất
phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu thao tác đã điều phối
có chạy hay không. Hãy kiểm tra biên lai của nó trước khi đưa ra quyết định khác.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh
cục bộ. Đối với việc bàn giao backend, hãy xác minh riêng mọi
[biên lai mount lịch sử](./backend-handoff.md#historical-mounts).

### Dàn dựng gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với direct gateway, hãy yêu cầu dàn dựng trong lần phân phối Files **đầu tiên**.
Từ một bản checkout controller đã build với chính sách ứng dụng đã được xem xét, hãy dừng
ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị sẽ xác minh cây thư mục ứng viên trong khi trang gốc vẫn đang hoạt động trực tiếp.
Một bước chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt,
quá trình chuyển tiếp `preserve` kiểm tra hạ tầng đang chạy cùng cây thư mục nguồn
và đích đã được xem xét. Việc quay lại cũng kiểm tra thế hệ đã chọn.

Nếu bản phát hành thay đổi một mô-đun OpenResty hiện có, cả hai đầu ngang hàng phải hỗ trợ
`--stage-gateway-lua`. Hãy truyền cờ này cùng với `--stage-direct-gateway` trong lần
chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644`
được phép thay đổi trong cây thư mục được mount. Thư mục này phải vẫn được mount ở chế độ chỉ đọc
trong cùng container gateway đó.

Trong điểm dừng được giữ lại, bên nhận sẽ xác minh các byte đã mount, kiểm tra
cấu hình và cho phép tải lại một lần sau khi xác thực. Hệ thống phải quan sát thấy các worker
thay thế ổn định dưới cùng tiến trình master. Nếu thiếu phản hồi hoặc các worker
bị lệch trạng thái, hãy giữ lại cả hai bản build, bản ghi dừng và nhật ký bên nhận. Đối soát
thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu một lần tải lên direct gateway bị từ chối trước khi xuất bản, CLI bên nhận sẽ thoát
với mã `GATEWAY_UPLOAD_REFUSED` và bảo toàn nhật ký bên nhận mà không sửa đổi
bộ chọn trực tiếp hay các ứng dụng đang chạy. Cả controller và CLI bên nhận
đều có thể xem xét một lần thử lại chỉ dành cho nội dung tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec
khôi phục các đầu vào dàn dựng ban đầu từ nhật ký chuẩn bị. Bước xem xét sẽ xác minh
yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn trực tiếp
và bằng chứng từ chối (giao thức 1 kiểm tra một tệp tải lên bị từ chối còn nguyên vẹn
có kích thước tệp lưu trữ và SHA-256 khớp; giao thức 2 xác minh niêm phong từ chối có kiểu). Việc thử lại chỉ dàn dựng cây nội dung tĩnh mà không cài đặt lại ứng dụng,
chuyển đổi bộ chọn hay tải lại gateway.

Đối với một stack cây làm việc cục bộ có giữ lại các container, hãy xem
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và
chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang được mount trực tiếp.

`omnitron fleet publish-assets` lưu giữ riêng biệt các tài nguyên công khai bất biến.
Chọn một ID node hoặc `--local` và cung cấp `--request` kèm thông tin chủ sở hữu cùng
danh mục nguồn đã ghim. Biên lai báo cáo số tệp đã thêm và tái sử dụng.
Điều này có thể giữ cho các chunk đã băm cũ vẫn khả dụng với trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh bên nhận ẩn chạy dưới tài khoản dịch vụ đã đăng ký
với các bộ mô tả tệp lưu trữ riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi xuất bản:
`omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và
bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và
thư mục khóa riêng tư, `omnitron fleet receive-static` truyền luồng và xác thực
tệp lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối
ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp,
và `omnitron fleet gateway-operation` xử lý một đợt xuất bản đã được phê duyệt. Hãy chạy
quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem thêm
[hướng dẫn nâng cấp host](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ nạp từ đĩa. Các ứng dụng bị thiếu hoặc các đường dẫn phát hành lỗi thời sẽ khiến bước kiểm tra tiền điều kiện thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không thay đổi liên kết Node toàn cục của host. Các bản nâng cấp Systemd bảo toàn liên kết runtime đã ghi nhận của unit. Các bước kiểm tra tình trạng riêng của ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor được giới hạn phạm vi tường minh khi nâng cấp một host đang chạy phần mềm khác.
