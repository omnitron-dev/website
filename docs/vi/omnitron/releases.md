---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Build từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên một stack và lưu giữ đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc build một artifact khỏi việc triển khai artifact đó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng của nó. Quá trình build chạy trong các bản clone sạch và lưu trữ các gate, artifact cùng manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cung cấp cho build runner một tài khoản chỉ đọc (reader) riêng biệt. Xác minh rằng các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong pnpm catalog của bạn và registry lockfile kết quả. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ cho repository của dự án tiêu dùng (consumer). Hãy commit hook đó và lockfile đã được cập nhật của nó. Dừng các ứng dụng đang chạy từ working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace của dự án tiêu dùng:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các gói đã chọn và xác minh độ phân giải vật lý của chúng trên toàn bộ các workspace importer. Một profile riêng tư dưới `.omnitron/dev-sdk` cung cấp các phần ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Hãy giữ cho lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ các bản build thành công, rồi làm mới các ứng dụng trực tuyến bị ảnh hưởng có chính sách watch được bật trong stack cục bộ được đặt tên. Một frontend Vite có thể phục vụ các module đã build của các gói được chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt profile riêng lẻ. Tiếp tục với `omnitron sdk dev --stack dev`. Lựa chọn đã lưu được giữ nguyên, nhưng watcher là một tiến trình tiền cảnh (foreground): nó dừng lại khi lệnh đó thoát.

Việc thay đổi lựa chọn trước hết sẽ lưu giữ bản cài đặt dependency và các kết quả build hiện tại trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK trước đó mà không cần build lại hay phân giải dependency lần nữa. Hãy đặt cache trên một ổ đĩa phát triển có đủ dung lượng cho số byte lưu giữ được báo cáo. Một lệnh rebuild một lần (one-shot) tường minh hoặc một lần khởi động đã được duyệt (reviewed start) cũng lưu giữ một bản sao khôi phục khi lựa chọn đã ở trạng thái hoạt động. Một lần hit cache Turbo vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK đều nêu tên pha tiếp theo và đưa ra thời lượng của pha vừa hoàn thành cùng với tổng thời gian đã trôi qua. Pha kiểm kê (Inventory) đo lường các tệp đã chọn. Pha lưu giữ (Retention) sao chép chúng và kiểm tra các bản sao. Pha xác minh (Verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm các dependency và các kết quả được tạo ra.

Việc đọc tệp, kiểm tra đầu vào và các thao tác sao chép độc lập chạy với mức độ đồng thời có giới hạn. Bằng chứng ghi lại nội dung, quyền (mode) và các liên kết tượng trưng (symbolic link) theo thứ tự tất định. Nếu việc sao chép thất bại, tất cả các tiến trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lần ghi bị gián đoạn không thể xác định được quyền sở hữu. Hãy dừng các tiến trình tiêu dùng mã nguồn trước khi khôi phục; hết thời gian chờ (timeout) không phải là bằng chứng cho thấy một tiến trình ghi cũ đã dừng.

Đối với một working-tree stack được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó đã giữ lại hạ tầng. Lấy một bản đánh giá khởi động (start review) mới trên trạng thái đã dừng đó, rồi truyền digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi động cho lần dừng đó. Các thế hệ (generation) ứng dụng đầu tiên được xác nhận sẽ thiết lập các biên nhận (receipt) SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR (`watch: false`) được báo cáo riêng. Thêm `--no-watch` để thực hiện một lần khởi động đã được duyệt duy nhất.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã được xác minh. Thêm `--stack dev` để kiểm tra các biên nhận hiện có đối chiếu với các thế hệ hiện tại của owner. Sau khi dừng các ứng dụng sử dụng dev SDK, hãy chọn lệnh tương ứng với hình thức phân phối trong lockfile của dự án.

| Phân phối dự án | Quay lại từ phát triển | Xác minh |
| --- | --- | --- |
| Gói npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với registry lockfile đã đóng băng. |
| Các tệp lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của tệp lưu trữ, các mã băm lockfile, các tệp gói đã cài đặt và các dependency bắc cầu của framework khớp nhau. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` và repository mã nguồn để tái tạo. Trình build kiểm tra các tệp lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Build lại một artifact {#rebuilding-an-artifact}

Một bản build có chỉ định mục tiêu (targeted build) phân giải cùng tên các stack như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi trùng tên. Việc chọn artifact, các chương trình di trú cơ sở dữ liệu (database migration) và các tệp tĩnh của gateway đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng bản build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình build clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất ngược lên tới thư mục gốc của repository. Thư mục chứa lockfile đó quản lý việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` làm runtime dependency cho mọi ứng dụng bootstrap. Trong quá trình đóng gói, trình build phân giải điểm đầu vào công khai của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ thất bại ở bước kiểm tra này trước khi tệp lưu trữ được ghi.

Build từ các commit dự án và framework sạch với các lockfile đã check-in và trình quản lý gói đã ghim của chúng. Dấu thời gian build trong một gói framework sạch là thời điểm commit; bản ghi phát hành lưu lại thời điểm bản build thực sự chạy. Một bản xuất mã nguồn không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` theo số giây Unix nguyên cho dấu build. CI so sánh mã SHA-256 của hai tệp lưu trữ được biên dịch và đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm tệp lưu trữ giống nhau xác định các byte được phân phối. Tự thân chúng không xác định một tiến trình đang chạy, hay chứng minh rằng các native dependency được build cho macOS sẽ chạy được trên Linux. Hãy dùng biên nhận khởi chạy (launch receipt) và runtime của máy đích khi kiểm tra một stack.

### Chọn lưu trữ build {#choose-build-storage}

Trình build gốc, danh mục phát hành (release catalog), việc kiểm tra artifact và dọn dẹp đều sử dụng cùng một biến `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong môi trường của cả controller và CLI để đưa các bản checkout mã nguồn, dependency build đã cài đặt, nhật ký và artifact lên một ổ đĩa chuyên dụng.

Tạo các thư mục trên một ổ đĩa build đã được gắn (mounted) trước. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn gắn thay thế hoặc quay về ổ đĩa hệ thống. Các kết quả build tạm thời sử dụng một thư mục riêng tư duy nhất nằm dưới thư mục gốc tạm của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng tư đó; quá trình hoàn tất bình thường, thất bại và hủy bỏ đều sẽ xóa nó. Việc chấm dứt đột ngột tiến trình build có thể để lại dữ liệu nháp. Hãy giữ đường dẫn gốc tạm thời ngắn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ các tệp tạm thời.

Việc lựa chọn lưu trữ thuộc về máy chủ (host). Các cấu hình ghi đè môi trường theo từng bản build không thể thay đổi các đường dẫn này. Việc thay đổi thư mục không tự di chuyển một danh mục hiện có: hãy bảo toàn các artifact và đăng ký của nó, đồng thời phối hợp mọi quá trình di dời với các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt thông thường đã được duyệt.

### Đánh giá chất lượng một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các dependency trong mỗi bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm được dự án ghim. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của bản checkout khác cũng tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng các lockfile khớp nhau không biến nó thành bản cài đặt của bản checkout này. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` để cài đặt khi kho lưu trữ đã chứa mọi gói cần thiết. Một gói bị thiếu là một điều kiện tiên quyết thất bại. Giữ nguyên lockfile, các bước kiểm tra tính toàn vẹn của tệp lưu trữ và các script build được cho phép. Việc chạy trực tiếp một tệp nhị phân kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm đầu vào thông thường của trình quản lý gói đã vượt qua. Các native dependency phải khớp với Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc bao phủ các tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự định và sử dụng trình build hiện có. Nó tạo các bản clone mới, cài đặt từ lockfile đã đóng băng và ghi lại các gate cùng artifact đã khai báo. Đối với các tệp lưu trữ framework được vendor, hãy cung cấp đầy đủ revision mã nguồn của chúng và một repository cục bộ chứa revision đó; trình build sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã/khai báo phụ trợ, với chế độ đọc cache Turbo bị tắt. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi tệp lưu trữ đã commit trước khi việc cài đặt ứng dụng hoặc các gate chạy. Một Git repository cục bộ là nguồn được hỗ trợ và không yêu cầu phải push lên từ xa.

Các bản build gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với một SDK lịch sử, hãy giữ các công cụ build mà revision đó yêu cầu trên `PATH` của trình build cô lập. Nếu các script build của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản build đã khai báo của gói trong cùng image, với cùng `PATH` và chính sách mạng, trước khi đánh giá chất lượng toàn bộ bản phát hành. Biên nhận cho bản build đầy đủ sẽ xác định các artifact kết quả.

Một thư mục controller cô lập giữ cho các đăng ký đánh giá chất lượng và kết quả đầu ra tách khỏi registry của một controller đang chạy. Tạo một thư mục mới cho lần thử đó, giữ daemon của nó ở trạng thái dừng và sử dụng cùng một thư mục cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có của nó, tuyệt đối không dùng cả hai. Nếu không có cái nào, manifest sẽ ghi lại `not-run`; một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã vượt qua. `OMNITRON_HOME` cô lập trạng thái của controller, chứ không cô lập các cơ sở dữ liệu kiểm thử, các cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng các thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đóng băng của nó. Cơ chế tái sử dụng bản dựng băm các quy tắc override hiệu lực của pnpm, thứ tự của chúng và nội dung các tệp lưu trữ override cục bộ. Do đó, các tệp được định danh theo phiên bản, bí danh (alias), bộ chọn theo gói cha và việc loại bỏ phụ thuộc đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của tệp lưu trữ tại cùng một đường dẫn sẽ vô hiệu hóa việc tái sử dụng; một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các tệp lưu trữ override cục bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng override được hỗ trợ của nó hẹp hơn. Cụ thể, cú pháp `parent>child` của pnpm nhắm vào phụ thuộc con trực tiếp, trong khi override lồng nhau của npm còn ảnh hưởng đến các hậu duệ sâu hơn. Omnitron từ chối chuyển đổi không được hỗ trợ thay vì mở rộng phạm vi tác động của nó. Các tệp lưu trữ cục bộ có định danh phiên bản cũng yêu cầu đường dẫn phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Lệnh này đóng gói đồ thị đã cài đặt và được xác minh cho đích đã chọn. Nó không nới lỏng các bước kiểm tra mã nguồn, lockfile, tệp lưu trữ hay tiếp nhận tại runtime. Xem thêm [ngữ nghĩa override gốc của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa override gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất. Hãy sử dụng Git credential helper hoặc SSH agent để xác thực. Các bản dựng phát hành sẽ từ chối các URL từ xa có chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi sao chép (clone) hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng sẽ được báo cáo là **invalid manifest**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn tất. Danh mục sẽ giữ lại siêu dữ liệu thô của nó, bao gồm cả các manifest của bên tạo được nhúng bên trong. Quá trình tiếp nhận kiểm tra cùng các danh tính đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục một manifest gốc đã được xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực giá trị băm (digest) của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng trên controller từ CLI hoặc mục **Releases → Build** trong Console. Cả hai đều gửi đến cùng một dịch vụ Netron. ID tác vụ (job ID) được trả về dùng để định danh công việc trên các client. Việc đóng client sẽ để tác vụ tiếp tục chạy dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, slot dựng và khả năng hỗ trợ xuất bản. Hộp thoại dựng trên Console đọc cùng các khả năng này và tương thích với các controller cũ hơn chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ đang tồn tại. Sử dụng ID đó để theo dõi hoặc hủy tác vụ. Theo mặc định, controller khởi chạy tối đa hai bản dựng, hoặc một bản dựng trên máy dựng đơn CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình thực thể (instance) sao cho phù hợp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Việc hủy một tác vụ đang trong hàng đợi sẽ loại bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang chờ trong hàng đợi và đang chạy xuất hiện trong giao diện **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên tất cả các dự án. Operator có thể hủy một tác vụ. Viewer có thể kiểm tra tiến độ của nó. Các ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên các biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn thành được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại tác vụ đó.

#### Triển khai một bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Hãy dựng trên một máy khớp với đích thực thi, bao gồm tệp thực thi Node, ABI và libc. Điểm vào `release build` chạy ở nền trước hỗ trợ các trình dựng CI cô lập không có controller hoạt động. Một kho lưu trữ phát hành tương thích S3 dùng chung đã được cấu hình sẽ chuyển tải các bản phát hành đạt chuẩn giữa trình dựng và controller. Chỉ mục (index) được xuất bản sau khi toàn bộ các byte đã đến nơi. Các tiến trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và cam kết một chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các bên xuất bản đồng thời với các bản dựng khác nhau dưới cùng một ID không thể ghi đè lên payload đã thắng. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất với chỉ mục hiện tại. Các tiến trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản hoặc kéo từ kho dùng chung trước khi bật ghi định dạng 2. Các tiến trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi sẽ giữ nguyên định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa sẽ xuất bản một bản chụp (snapshot) định dạng 2 đã được xác minh. Các ứng dụng đã được cài đặt sẵn sử dụng lựa chọn cục bộ của chúng. Endpoint S3 phải hỗ trợ các thao tác PUT có điều kiện và ETag mạnh.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo một đích đã được cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm tra đều đạt và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm SHA-256 của chỉ mục. Nếu controller bị mất phản hồi, hãy kiểm tra tác vụ và sử dụng `release push <id>` để đối soát bản dựng đã hoàn tất. Một trình dựng cô lập vẫn có thể chạy bản dựng nền trước và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID phát hành chính xác. Bước kiểm tra ban đầu là chỉ đọc. **Fetch and verify** chuyển một bản phát hành còn thiếu vào danh mục của controller và lặp lại bước tiếp nhận đích. Quá trình chuẩn bị cũng dàn dựng sẵn các tệp lưu trữ đã cài đặt cho một stack cục bộ. Các operator trên các stack khác nhau cùng yêu cầu một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn chỉnh được giữ nguyên để phục vụ điều tra. Lệnh tường minh `stack start --release` có thể tự tải về từ kho đã cấu hình. Cơ chế tự động khôi phục sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Một quá trình truyền tải đã hoàn tất hoặc một luồng tiến độ không khả dụng không đồng nghĩa với việc khởi chạy đã ổn định. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Việc khôi phục (rollback) sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu đã lưu trữ.

Các slot dựng và hợp đồng thuê triển khai (deployment lease) bảo vệ những tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập. Các bản triển khai bất biến chờ tối đa năm phút cho một tiến trình ghi đã được xác định trên một node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 báo cáo xung đột ngay lập tức. `stack progress` và giao diện triển khai của Console hiển thị node đang bị chiếm dụng và stack đang giữ nó. Các node khác đã được cấp phát sẽ được giải phóng trong khi chờ. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết cần phải được kiểm tra. Tất cả các node đích phải có thể kết nối được để xin cấp hợp đồng thuê cho một bản triển khai bất biến.

Tài liệu thiết kế control-plane mô tả ranh giới quyền sở hữu và các kịch bản lỗi đối với các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi nhận gói Git sở hữu nó trong `artifacts[].packageSource`. Bản đồ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục được khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256, cùng với đường dẫn đã biên dịch và SHA-256 từ bao đóng (closure) thực tế được đóng gói. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và các ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi nhận các khai báo của stack đó. Khi không có stack nào được chọn, nó kết hợp các stack đã cấu hình và từ chối các liên kết (binding) xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh được các migration nào đã chạy trong một cơ sở dữ liệu, cũng không kiểm kê mọi tệp mã nguồn được import. Một registry có thể thay đổi khi thêm migration; dấu vân tay (fingerprint) của nó tách biệt với bản đồ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh nội dung các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được nhập vào giữ nguyên bản ghi của bên tạo. Việc thiếu bản ghi trong một artifact cũ hơn mang nghĩa **unknown**, và một bản đồ tệp migration rỗng không chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra tệp lưu trữ mà không chạy nó {#inspect-an-archive-without-running-it}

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được rà soát, độc lập với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo gốc và đích của nó, bao đóng đã được xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng cơ chế nạp bản phát hành, giải nén có giới hạn và xác minh toàn bộ bao đóng. Nó chấp nhận một đích khác với máy thực hiện kiểm tra và không bao giờ import mã ứng dụng, khởi chạy tiến trình chủ sở hữu hay ghi nhận một lượt cài đặt. Các tệp được yêu cầu phải là các thành phần tệp thông thường vật lý. Quá trình băm được thực hiện theo luồng (stream); `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài tệp khởi chạy đầu vào. Các bản sao tạm thời riêng tư sẽ bị xóa cả khi thành công lẫn khi thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối với manifest đáng tin cậy, chứ không chứng minh quyền triển khai, việc đã vượt qua các cổng phát hành, hành vi ứng dụng hay tính an toàn của migration. Một tệp lưu trữ cũ không có bản ghi về điểm khởi chạy đã biên dịch, bao đóng hoặc đích sẽ bị từ chối. Trình nạp dùng chung xác minh tất cả các tệp lưu trữ trong bản phát hành đã chọn, vì vậy một artifact anh em bị thiếu hoặc bị hỏng cũng khiến quá trình kiểm tra bị từ chối.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một kho lưu trữ ứng dụng đã được kiểm tra chứa mã đã biên dịch, các phụ thuộc
production, các gói tùy chọn đã cài đặt và các peer dependency đã phân giải. Hãy
build nó với hệ điều hành, kiến trúc, tệp nhị phân Node và libc mục tiêu. Lệnh
`omnitron release show <release>` và mục **Releases → Built with** hiển thị mục
tiêu này. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng
bao gồm digest của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp bootstrap của riêng mình. Quá trình
cài đặt cục bộ và từ xa đều giữ nguyên cùng một đồ thị phụ thuộc đã lưu trữ:
byte của gói, các peer, các phụ thuộc tùy chọn và danh tính mô-đun vẫn là những
thành phần được bản build chấp nhận. Một owner được cập nhật độc lập cung cấp
cơ chế giám sát tiến trình và chính xác tệp thực thi Node; nó không thay thế các
gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của
owner là các danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng một cơ chế giải nén kho lưu trữ có giới hạn và
xác minh tính đóng kín (closure verification). Trước khi thực thi, chúng xác
minh digest và kích thước của kho lưu trữ, điểm khởi chạy đã biên dịch, đồ thị
gói riêng tư, toàn bộ payload, mục tiêu và các tùy chọn Node được phép. Quá trình
phân phối đã kiểm tra chạy ngoại tuyến, không cài đặt thêm phụ thuộc hay liên kết
lại đồ thị. Mọi sự không khớp sẽ từ chối thao tác kèm theo nguyên nhân; hãy
build lại cho mục tiêu yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa
một kho lưu trữ đã cài đặt.

Quá trình tiếp nhận từ xa và phân phối đã kiểm tra sử dụng cùng một đầu dò owner
gốc đã xác thực. Đầu dò này xác minh trình giám sát đã đăng ký, tiến trình đang
chạy, runtime được niêm phong và giao thức thực thi thường trú Netron riêng tư
1. Đầu dò đo đạc mục tiêu bằng tệp thực thi Node thực tế của owner, độc lập với
controller và shell đăng nhập SSH. Quá trình tiếp nhận so sánh nền tảng, kiến
trúc, phiên bản Node, ABI gốc, mã SHA-256 của tệp thực thi và libc với bên tạo
ra từng artifact. Một commit framework trùng khớp không thể thay thế cho bằng
chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó;
owner cung cấp liên kết thực thi. Owner ID, PID và epoch của controller được
kiểm tra trước khi phân phối, đăng ký và khởi động. Một giao thức không xác
định, daemon bị gắn ghép hoặc quyền cấp bị thay đổi sẽ từ chối thao tác. Các
kiểm tra này bảo toàn các yêu cầu về vai trò và cô lập bên nhận hiện có; chúng
không phải là một giao dịch xuyên nút. Một owner cũ hơn có thể chạy SDK tương
thích riêng của ứng dụng mà không cần yêu cầu các khả năng biên nhận khởi chạy
mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá
trị được ghi trong kho lưu trữ. Các đường dẫn mô-đun, trình nạp (loader) và
preload bổ sung không thể được chứng thực. Sau khi khởi động, owner xác minh điểm
vào của ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy cho phép
CLI và Console phân biệt giữa lịch sử phân phối và bản phát hành mà một tiến
trình đang thực sự chạy.

### Diễn giải một lần khởi động từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi riêng biệt. Nút tiếp nhận đã khởi động ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và trạng thái sức khỏe của ứng dụng trước khi lặp lại thao tác khởi động.

Controller có thể đọc thông tin chẩn đoán theo phạm vi của bên nhận sau khi phản hồi SSH bị mất. Nó phân biệt được kết quả đang chờ, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi động một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn nằm lại trên nút tiếp nhận.

Quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra chưa hoàn tất duy nhất là những thăm dò sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và kết quả cấp phát đầy đủ trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể tách biệt mã ứng dụng của nó khỏi bản checkout của lập
trình viên. Bản phát hành được chọn của nó xác định kho lưu trữ và manifest
dùng cho các lần khởi động sau. Cấu hình của dự án đã đăng ký vẫn cung cấp các
thư mục làm việc, môi trường, vị trí dữ liệu và hạ tầng của nó. Một stack chưa
từng chọn bản phát hành nào sẽ tiếp tục khởi động từ cây làm việc (working tree)
của nó.

Quá trình tiếp nhận so sánh các đầu vào nguồn của cấu hình với commit của bản
phát hành. Các lệnh import tương đối có thể trỏ tới các cấu hình ngang hàng hoặc
tệp dùng chung ở bất kỳ đâu trong cùng repository; những tệp đó và các thư mục
cấu hình được đóng gói kèm theo đều tham gia vào quá trình kiểm tra. Cả liên kết
tượng trưng (symbolic link) được sử dụng và đích phân giải của nó đều tham gia:
chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có nội dung byte
hiện tại giống hệt. Mọi liên kết được sử dụng phải được theo dõi (tracked), bao
gồm cả các liên kết trong đường dẫn thư mục; đích phân giải của nó phải nằm
trong cùng repository và không thể là một đầu vào nguồn bị bỏ qua (ignored). Các
quy tắc tương tự áp dụng cho các liên kết được sử dụng bởi các tệp cấu hình đóng
gói kèm theo. Liên kết không được theo dõi hoặc thoát ra ngoài, đích bị bỏ qua,
mã được import từ bên ngoài repository và mã nguồn bên trong Git submodule không
có liên kết xác minh riêng sẽ bị từ chối tiếp nhận.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập các
tệp được kiểm tra. Các tệp runtime thông thường bị bỏ qua, chẳng hạn như các
secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là các đầu vào runtime
mà byte của chúng không được xác minh đối chiếu với commit phát hành. Ngoại lệ
này không làm cho mã được import bị bỏ qua hay đích bị bỏ qua của một symlink
được sử dụng trở nên hợp lệ. Một biên nhận nguồn không chứng thực mọi tệp hoặc
dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng cần một
   điểm vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng
   dụng bootstrap phải tự phân giải bộ điều hợp Titan và Omnitron tương thích của
   riêng mình. Theo mặc định, tệp bootstrap được đóng gói là
   `dist/bootstrap.js`. Thiết lập `releaseEntry` của ứng dụng để chọn một tệp
   JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị sẽ xác minh các kho lưu trữ và đưa chúng vào vùng đệm
   (stage) trong một thư mục riêng tư. Nó có thể chạy trong khi stack đang phục
   vụ lưu lượng. Một lần chuẩn bị thành công có thể báo cáo `prepared: true`,
   `ok: false`, `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng
   dụng đang hoạt động vẫn dùng mã trước đó. Đối với một stack cục bộ được sở
   hữu độc lập, `declarations: "refresh-required"` có nghĩa là controller cần các
   khai báo từ ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn. Quản
   trị viên chạy `omnitron topology refresh <project> <stack> --release <release>`
   trong khi bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập trên
   từng ứng dụng. Kiểm tra lại việc tiếp nhận và chạy `stack start <project> <stack>
   --release <release> --infrastructure preserve --dry-run` để rà soát các tài
   nguyên thực tế trước khi lên lịch dừng. Một vị trí triển khai (placement) yêu
   cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu
   và các container khác của stack tiếp tục chạy, hãy rà soát
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau
   đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này sẽ dừng các
   ứng dụng, tắt tự động khôi phục và bảo toàn quyền sở hữu hạ tầng cũng như bản
   phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ qua
   `--keep-infrastructure` khi kế hoạch đã rà soát có bao gồm việc xóa
   container. Giữ bản phát hành trước đó hoặc cây làm việc sẵn sàng cho việc
   khôi phục.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   trạng thái sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn.
   Một lần khởi động thông thường tiếp theo, bao gồm cả quá trình khôi phục
   controller, sẽ chọn cùng manifest đó. Các lần tải lại dự án vẫn giữ nguyên
   mục nhập bản phát hành vật lý.

Controller lưu ID đã chọn và mã SHA-256 của manifest trong SQLite. Owner giữ
các ứng dụng ở trạng thái cô lập (fenced) trong khi định nghĩa của chúng thay
đổi. Nếu owner làm mất một xác nhận (acknowledgement) trong quá trình chuyển
đổi, hãy kiểm tra stack trước khi ban hành lệnh khởi động tường minh để hoàn tất
thao tác. Nội dung phát hành bị thay đổi hoặc bị thiếu sẽ chặn quá trình khởi
chạy.

Trước khi kiểm thử khả năng khôi phục sự cố của controller, hãy kiểm tra để
chắc chắn `execution.recovery.status` đang là `ready` cho thế hệ mới. Việc
dừng hoặc khởi động một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Sự cố
xảy ra trước khi có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục
vụ các ứng dụng của nó và trình giám sát phải chờ đối soát. Xem [Khôi phục sau
sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để hoàn tác (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy
cùng lệnh khởi động đó với ID bản phát hành trước đó. Nếu nguồn ban đầu là cây
làm việc, hãy sử dụng `omnitron stack start <project> <stack> --working-tree`.
Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các migration cơ sở dữ
liệu, lượt ghi bên ngoài và sự kiện đến trong thời gian ngừng hoạt động cần có
kế hoạch tương thích và khôi phục riêng. Việc hoàn tác mã nguồn không khôi phục
dữ liệu đó.

Việc ghim cục bộ yêu cầu một execution owner độc lập đang kết nối trên macOS
hoặc Linux và mã digest của tệp thực thi Node được ghi lại tại thời điểm build.
Một phân bổ thuộc sở hữu của controller khác sẽ lấy bản phát hành của nó từ
controller đó. Một gateway cục bộ đang phục vụ thư mục tĩnh có thể thay đổi
trong cây làm việc không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng
phụ thuộc vào một script hoặc symlink bên ngoài kho lưu trữ phải đóng gói phụ
thuộc đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Sử dụng cùng quy trình chuẩn bị release, dừng có rà soát và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển không ghim phiên bản (unpinned) cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận release trên Console sẽ hiển thị các bản đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo bản nâng cấp owner bắt buộc trước khi release được chọn thay đổi.

1. Giữ lại cấu hình, release trước đó và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và release mới, bao gồm đầy đủ các bản lưu trữ producer cho mọi ứng dụng được nhập. Chỉ riêng mã băm script của một worker dùng chung không ghim được SDK mà nó nhập vào.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục tài nguyên được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và những container khác của nó cần được giữ nguyên.
3. Khởi động release mới một cách tường minh. Owner xác minh chính xác các generation đã dừng, hủy bỏ các trình theo dõi mã nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các bản đăng ký nằm ngoài đồ thị đích. Sau đó, nó tiếp nhận quy trình khởi động bình thường theo thứ tự phụ thuộc. Nhật ký (logs), artifact và hạ tầng đều được bảo toàn.
4. Xác minh release quan sát được và tình trạng hoạt động (health) của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh quá trình khởi động đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn trong SQLite. Quá trình khởi động hệ thống (boot) và tự động tiếp tục (automatic resume) không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để rollback, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh release trước đó của nó. Các bản đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ các artifact đóng kín (sealed) ban đầu đó. Một kế hoạch cũ (stale), tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững (durable write) thất bại sẽ chặn quá trình chuyển đổi; chúng không được coi là đã gỡ bỏ thành công.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ đồ thị producer đóng kín của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có rà soát đối với tất cả các ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và cũng không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và một release được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc (working tree) đã đăng ký hoặc từ một release được chọn. Một máy chủ cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không đồng nghĩa với việc mã nguồn đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính release quan sát được và điểm vào (entry point) của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**.
`stack start --working-tree` thay đổi các lần khởi chạy sau đó cho tất cả các ứng dụng trong stack và yêu cầu một lần dừng có rà soát đối với stack đó. `project reread` bảo toàn release đã chọn. Hiện tại không có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã nguồn working-tree và mã nguồn release. Không thay thế payload đã cài đặt hoặc tự ý định nghĩa lại mục nhập owner để mô phỏng cơ chế đó: làm vậy sẽ bỏ qua quá trình lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững trong các bước khởi động, đọc lại (reread) và chẩn đoán, cùng với quá trình chuyển đổi owner giới hạn trong phạm vi các ứng dụng được chọn. Nó phải bảo toàn danh tính các tiến trình khác, chịu được gián đoạn controller và giữ lại nguồn trước đó để rollback. Cho đến khi hợp đồng đó được triển khai và kiểm định, một stack chứa các dịch vụ khoa học dùng chung hoặc dịch vụ production không được phép chuyển sang chế độ phát triển chỉ để sửa lỗi frontend.

### Sử dụng một ứng dụng từ dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một release của producer được dựng độc lập. Release của producer phải tồn tại sẵn trong kho lưu trữ release của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng giá trị băm đó tại **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Dựng (build) consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các cổng kiểm soát (gates) của producer, kích thước và digest của bản lưu trữ, điểm vào đóng băng (frozen entry), nguồn gói và đích thực thi (execution target). Một bản lưu trữ cũ không có các bản ghi đó sẽ không thể nhập được. Bí danh (alias) của consumer chỉ thay đổi tên ứng dụng trong stack của nó; nó không dựng lại bản lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer và bản lưu trữ của nó, nên vẫn giữ được tính tự chủ ngay cả khi release độc lập của producer sau này bị xóa khỏi kho lưu trữ. Các lần nhập lồng nhau (nested imports) bảo toàn mọi tham chiếu producer và kết quả gate độc lập của nó.

Trong **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem repository và commit của producer, commit SDK, target và chuỗi manifest của nó. Đầu ra văn bản và JSON trên CLI cũng hiển thị cùng nguồn gốc theo từng ứng dụng như vậy. Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản dựng của chính nó. Đây là các đầu vào bản dựng đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng quy trình cài đặt release **cục bộ** đã xác minh. Hãy chuẩn bị và chọn release consumer như đã mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong bản lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một `cwd` tường minh có thể trỏ tới dữ liệu có thể thay đổi ở bên ngoài, nhưng không được đưa lại mã nguồn runtime hoặc các phụ thuộc từ một bản checkout phát triển. Một mục `releaseFrom` không thể đồng thời ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật trình theo dõi (watcher).

Quá trình chuẩn bị xác minh mã nguồn mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và topology vẫn chưa được biết cho đến khi khai báo của nó khả dụng thông qua vòng đời ứng dụng thông thường; một bản nhập chưa phân giải được sẽ được báo cáo tường minh. Khi thay thế một release đã chọn, bước kiểm tra migration sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn quá trình cập nhật.

Việc triển khai từ xa một ứng dụng được nhập sẽ bị từ chối trước khi có bất kỳ thay đổi nào về cấp phát (provisioning) hay đăng ký. Việc đó đòi hỏi các khai báo triển khai được producer thu thập sẵn và một owner từ xa tương thích; một bản nhập cục bộ không cấp các năng lực đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy (launch receipt). Release đã chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng cả hai đều không được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn kết một artifact của release vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ như gateway cần các tệp được đóng gói trong artifact của một ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không cần khởi động tiến trình web nào. Trình dựng release sẽ bao gồm artifact được tham chiếu, kiểm tra khai báo gắn kết (mount) và ghi nhận mọi chương trình migration đã khai báo. Việc dựng release consumer đầu tiên không yêu cầu stack đang chạy hay bản cài đặt consumer nào có sẵn.

Trước khi khởi động stack, hãy chuẩn bị và chọn release consumer. Omnitron xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc (read-only) tại `target`. Phần chẩn đoán stack trong CLI và Console sẽ nêu tên ứng dụng, dịch vụ và target đang chờ được chọn. Topology có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để gắn kết đầu ra bền vững của nó với các byte đã được tiếp nhận khi khởi chạy. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider khởi tạo. Điều này không làm phát sinh phụ thuộc vào Omnitron bên trong bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn cho phép khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo nguồn gốc không xác định hoặc từ chối thao tác đòi hỏi thông tin đó. |

Metadata sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra lỗi `RuntimeOriginVerificationError`. Những lỗi này không bao giờ trở thành ngữ cảnh `unavailable`. Các tiến trình con của bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã kiểm tra đó. Quá trình phát triển trên working-tree vẫn giữ nguyên đường dẫn nạp thông thường.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập giữ lại thông tin release, manifest, archive, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng release đã chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới release đã chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một release consumer không bị hiểu nhầm là các bản triển khai xung đột nhau. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu.
Các bản nhập từ xa vẫn chịu sự ràng buộc của các giới hạn triển khai đã mô tả ở trên.

`ownerAttestation` mang giá trị `null` một cách tường minh: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy của process owner hay việc xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn không được báo cáo. SDK ứng dụng không thể bổ sung các năng lực owner không được hỗ trợ.

Đối với một script đã biên dịch chạy độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Lệnh này xác minh điểm vào thực tế của script; các biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế cho việc này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần nhập các API hệ thống tệp hoặc tiến trình. Quá trình phân tích (parsing) chỉ kiểm tra hợp lệ sáu trường danh tính; nó không tiếp nhận artifact hay chứng minh rằng bên gọi đã cung cấp metadata trung thực.

Đối với một bộ thu thập dữ liệu (data collector), hãy commit một phiên thu nhận (ingestion session) kèm theo ngữ cảnh này trước khi mở luồng bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước sau (downstream). Không gắn nhãn lại cho các dòng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime hiện tại của bộ tổng hợp. Hãy giữ rõ ràng việc thiếu bằng chứng lịch sử.

### Đóng gói một release đặc thù cho dự án {#package-a-project-specific-release}

Sử dụng điểm vào không giao diện (headless) `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest có chữ ký riêng hoặc các artifact gốc (native). Điền các tệp đã được phê duyệt vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi bản lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho các đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ một release hiện có khi hai trình dựng hoàn tất cùng một lúc.

## Xây dựng và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án. Commit dự án được chọn sẽ quyết định cách bộ điều khiển lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một importer của workspace. Bộ điều khiển phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ gốc với giá trị băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng và kiểm tra các tệp gói đã cài đặt. Không cần có bản checkout Omnitron nằm cùng cấp. Các tệp lưu trữ phải chứa một `gitHead` đầy đủ; các gói cũ hơn không có bằng chứng đó sẽ không thể xác lập commit framework của chúng. Thông tin xác thực registry thuộc về cấu hình trình quản lý gói, không nằm trong manifest bản phát hành.
- **Tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework cục bộ trong Git. Cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`. Trình tạo bản phát hành sẽ tự động build độc lập commit đó từ nguồn đã chọn, so sánh nội dung gói với các tệp lưu trữ, kiểm tra giá trị băm SHA-512 trong lockfile và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ hay tên nhánh cụ thể nào. Một manifest do dự án sử dụng tự viết không thể tự nó xác lập nguồn gốc của gói.
- **Checkout được liên kết.** Để phát triển framework, hãy trỏ các liên kết workspace tới một bản checkout Omnitron duy nhất. Bộ điều khiển build các gói được liên kết từ bản sao sạch của nó. Việc trộn lẫn các gói framework liên kết và từ registry sẽ làm bản build thất bại.

### Đọc kết quả build {#read-the-build-result}

Một manifest được giữ lại có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một kết quả gate và artifact đã được ghi nhận. `release build` chỉ thoát với mã **0** khi mọi kiểm tra được ghi nhận đều đạt và không có artifact nào thất bại, **1** khi có kiểm tra hoặc artifact thất bại, và **2** khi thiếu kiểm tra hoặc có kiểm tra chưa hoàn thành (bao gồm `--skip-gates`, quá thời gian chờ và các kiểm tra bị dừng đột ngột). Lỗi thất bại được ưu tiên hơn các kiểm tra chưa hoàn thành. Các tín hiệu hệ thống và ngoại lệ build xảy ra trước đó vẫn giữ nguyên mã thoát khác 0 thông thường.

Console đánh dấu bản build không thành công là thất bại, hiển thị lý do cụ thể theo gate hoặc artifact, đồng thời lưu lại release ID, manifest, nhật ký và từng kết quả riêng lẻ để chẩn đoán. Việc vượt qua các kiểm tra build không đồng nghĩa với việc được phép triển khai: các bước xét duyệt về đích đến, nguồn, runtime, vai trò và vòng đời vẫn chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và mức độ tin cậy là hai khía cạnh tách biệt. Omnitron sử dụng Git thay vì API của nhà cung cấp lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng, bản sao mirror và kho lưu trữ cục bộ đều dùng chung một quy chuẩn. Kho lưu trữ của gói chính thức chỉ là giá trị mặc định do metadata của nó cung cấp, không phải yêu cầu bắt buộc của nền tảng.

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một `refs/heads/...` đầy đủ yêu cầu commit chính xác phải thuộc nhánh đó; một `refs/tags/...` đầy đủ yêu cầu commit phải khớp với thẻ tag đó. Việc bỏ qua trường này không ngầm hiểu là `main`. Cấu hình được đọc từ commit dự án đã chọn. Thứ tự lựa chọn tuân theo một trình tự duy nhất: ghi đè lúc build, `omnitron.framework` đã commit, sau đó là metadata kho lưu trữ của gói framework đã khóa trong lockfile. Các gói cũ không có metadata kho lưu trữ sẽ dùng kho lưu trữ được khai báo bởi gói builder. Môi trường phát triển liên kết sử dụng bản checkout liên kết của nó trừ khi có nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ sẽ báo lỗi thất bại thay vì âm thầm chuyển sang nguồn khác.

Một ghi đè có chủ đích cho từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất kỳ ghi đè biến môi trường không rỗng nào đều yêu cầu phiên quản trị viên hiện hành và một bản ghi ý định kiểm toán bền vững trước khi quá trình build bắt đầu. Các script nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của bộ điều khiển. Nhật ký kiểm toán chỉ ghi lại tên các biến môi trường, không bao giờ ghi giá trị của chúng. Một đối tượng môi trường rỗng không được tính là ghi đè. Người vận hành vẫn có thể build các dự án đã đăng ký bằng cấu hình nguồn đã commit và môi trường hiện có của bộ điều khiển. CLI cục bộ hoạt động với quyền truy cập sẵn có của người dùng hệ điều hành gọi lệnh; việc kiểm tra tính hợp lệ của môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể xác thực cùng một yêu cầu bằng hàm thuần `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả về hợp đồng dữ liệu `FrameworkSource` và từ chối các trường không xác định, ref mơ hồ cũng như thông tin xác thực; nó không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản build thông thường không cần thêm trường nào. CLI và Console báo cáo kho lưu trữ, ref và commit chính xác đã chọn trong tiến trình build. Các ghi đè được ghi nhận cùng yêu cầu build, và manifest kết quả sẽ lưu giữ kho lưu trữ đã phân giải, commit chính xác cùng mọi ref bắt buộc. Console vô hiệu hóa tính năng ghi đè khi không có quyền quản trị viên hiện hành hoặc khi bộ điều khiển cũ hơn không báo cáo hỗ trợ; các bộ điều khiển đó vẫn giữ hành vi chọn nguồn trước đây. Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client riêng của pnpm. Workspace sạch đã chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng. Registry theo scope, TLS và tùy chọn proxy tuân theo cùng thứ tự ưu tiên như lệnh cài đặt đóng băng (frozen install). Quá trình xác minh tải xuống không bao giờ thực thi các hook vòng đời gói hoặc `.pnpmfile`. Các byte nén gốc phải khớp với giá trị SHA-512 đã commit trước khi nội dung của chúng có thể xác lập danh tính gói.

Chạy bộ điều khiển trong một môi trường thông thường không có các biến chuyển hướng kho lưu trữ/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn sẽ từ chối các ghi đè này vì chúng có thể làm thay đổi kho lưu trữ đang được kiểm tra. Trình thực thi bản phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ đòi hỏi phải xóa bỏ một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường bị cắt bớt một phần không được xem là môi trường tiến trình cô lập. Các Git credential helper và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký cung cấp commit đã chọn; không cần phải kết nối được tới dịch vụ lưu trữ dự án để clone các đầu vào cục bộ đó. Hãy chỉ định tường minh một kho lưu trữ SDK cục bộ khi commit của nó chỉ có trên máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình tạo bản phát hành vẫn tạo các bản sao sạch, thực hiện cài đặt đóng băng và các gate đã khai báo, đồng thời xác minh nội dung tệp lưu trữ. Cần có sẵn các gói phụ thuộc đã chuẩn bị trước hoặc một registry có thể truy cập; việc chọn Git cục bộ không tự làm cho các gói bị thiếu trở nên khả dụng. Để build hoàn toàn ngoại tuyến, hãy chuẩn bị trước các gói phụ thuộc đó và mọi dữ liệu mẫu (fixture) của gate.

Việc công bố mã nguồn lên máy chủ từ xa là một quan sát tách biệt tại thời điểm build. Một kho lưu trữ cục bộ có thể là đầu vào build hợp lệ mà không cần được đẩy lên từ xa. Lỗi mạng hoặc không thể tra cứu lịch sử tổ tiên commit là trạng thái **chưa xác minh (unverified)**, không phải bằng chứng cho thấy commit chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm (cached remote-tracking branches) không đủ để xác lập việc đã công bố. Chính sách `release.requireOnRemote` của stack sẽ quyết định liệu việc xác nhận đã công bố lên máy chủ từ xa có bắt buộc cho quá trình triển khai hay không. Khi bỏ trống hoặc đặt là `false`, việc công bố không phải điều kiện tiên quyết; bản phát hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, bao gồm cả đối với các producer được nhập vào. Các ghi đè nguồn không bỏ qua gate, kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ biểu thị nơi ứng dụng đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, gói phụ thuộc và gate đã khai báo phải sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` cho biết nguồn framework và số lượng gói. Dùng `--json` trên CLI để kiểm tra các phiên bản npm và giá trị băm toàn vẹn đã ghi nhận. Trên một stack từ xa, bản phát hành từ registry yêu cầu một execution owner đã xác minh và đích Node tương thích. SDK ứng dụng của nó vẫn giữ nguyên đồ thị gói đóng gói chính xác do producer xác định; nó không nhất thiết phải dùng chung commit SDK với owner. Chỉ nâng cấp riêng backend có thể vẫn để lại một owner cũ hơn phụ trách các ứng dụng.

Quy trình xét duyệt bản phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH đã đăng ký, xác minh host và endpoint Netron riêng tư giống như quá trình cài đặt. Nó không suy diễn khả năng tương thích từ phiên bản daemon công khai hay đòi hỏi ứng dụng phải dùng SDK của bộ điều khiển. Cơ chế thăm dò managed-owner từ xa hiện tại hỗ trợ các bản cài đặt systemd trên Linux; bản cài đặt cục bộ xác minh owner thường trú và tệp thực thi native trên máy chủ cục bộ. Việc thay đổi owner hoặc quyền cấp phép của bộ điều khiển sẽ làm mất hiệu lực bằng chứng. Một owner không khả dụng, đích chưa hoàn chỉnh hoặc daemon bị gắn chặt (coupled daemon) sẽ dẫn đến từ chối trước bất kỳ đợt di trú hay khởi động lại ứng dụng nào. Hãy khắc phục điều kiện được nêu và chạy lại kiểm tra bản phát hành; việc thay đổi nhãn build (build stamp) không xác lập khả năng tương thích.

Ghim `--project-commit` để tái tạo lại một bản build. Đối với các nguồn liên kết, `--omni-commit` chọn một phiên bản cụ thể. Đối với các gói từ registry, cờ này kiểm tra chính xác commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm cả gói tĩnh (static bundle) cho môi trường gateway của stack đó. Quá trình triển khai giữ lại các thư mục build đang được gắn kết bởi các gateway đang chạy và đã dừng, bao gồm cả những gateway cũ gắn trực tiếp một bản build. Một liên kết `current-<project>-<stack>` bị thiếu không định danh một bản build khác: điểm gắn kết gốc vẫn được bảo vệ khỏi việc dọn dẹp theo chính sách lưu giữ. Các tab trình duyệt đang mở vẫn giữ quyền truy cập vào các tài nguyên có mã băm nội dung của chúng khi một bản build mới hơn được xuất bản.

`--keep-source` giữ lại các bản sao build sau khi thành công. `--skip-gates` ghi nhận các gate ở trạng thái chưa chạy; tùy chọn này không tạo ra một bản phát hành đã xác minh phù hợp cho stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace dưới dạng release gate, hãy khai báo tên script của chúng trong tệp `package.json` của workspace. Ví dụ, đặt `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` khi cả hai script đều tồn tại. Từng script sẽ chạy tuần tự qua `pnpm run`. Một script bị thất bại hoặc bị gián đoạn sẽ khiến mọi gate phía sau bị đánh dấu là `not-run`. Chỉ dùng một định nghĩa gate cho mỗi workspace. Một dự án cung cấp đồng thời danh sách này và `scripts/gates.mjs` sẽ không vượt qua bước xác thực.

Hãy đọc kết quả gate và danh sách artifact trước khi triển khai. Manifest mô tả những gì đã được build; nhật ký kiểm toán của daemon mô tả bản phát hành nào mà một stack đã tiếp nhận.

## Hiểu rõ những gì được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một bản phát hành (release) là một bản build được lưu trữ và có thể được triển khai lên nhiều stack; việc build hoặc tải xuống bản phát hành không khởi động bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều nó xác lập |
| --- | --- |
| Release manifest | Các commit mã nguồn, cổng kiểm tra build (build gate) và các artifact đã đóng gói |
| Danh mục stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi kiểm toán `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì các probe đã đo đạc, trên stack nào và vào thời điểm nào |
| Ảnh chụp công bố Git | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Releases**. **Deployment state** liệt kê các stack của dự án, vị trí triển khai (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong phần chi tiết bản phát hành và chi tiết stack. Các liên kết stack và bản phát hành kết nối các chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận mức tải trung bình trong năm phút của máy chủ build vượt quá số lõi CPU khi các bước kiểm tra kết thúc; kết quả các cổng kiểm tra vẫn được tách riêng.

Ví dụ: `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình trong đó chỉ có stack từ xa đang chạy. Một bản phát hành lịch sử nằm cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build ấy sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã được xác minh: release ID, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời gian xác minh sẽ đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy được quan sát đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner phiên bản cũ, manifest xung đột và các bản phát hành bị trộn lẫn đều được hiển thị rõ ràng. Một biên nhận xác định artifact đã được chấp thuận (admitted) khi khởi chạy; nó không liên tục kiểm tra mã nguồn đã được nạp vào bộ nhớ. Tuyệt đối không suy luận danh tính khởi chạy từ bản ghi kiểm toán gần nhất, tên thư mục hoặc dấu vết build-cache. Một node không thể kết nối hoặc yêu cầu lấy danh mục thất bại sẽ giữ trạng thái không xác định, chứ không phải đã dừng hay trống. Biên nhận khởi chạy tin cậy node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là các chứng thực từ xa có chữ ký số để chống lại máy chủ bị xâm phạm hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận của nó. Bộ đọc dùng chung yêu cầu các giá trị này phải khớp nhau khi owner cung cấp `generation`. Điều này bao phủ các thread worker, process pool và các ứng dụng chỉ chạy worker vốn không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế tiến trình con sẽ làm mất hiệu lực biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, cơ chế thay thế tự động sẽ lặp lại bước xác minh tệp thực thi gốc và môi trường loader trước khi spawn. Khi danh sách thành viên ổn định, owner kiểm tra lại bản phát hành đã cài đặt và chỉ xác nhận chính xác các tiến trình con supervisor và pool worker đang sống được quan sát xuyên suốt quá trình kiểm tra đó. Tệp bị thay đổi, chấp thuận thất bại, thiếu worker hoặc dừng đồng thời sẽ giữ nguyên lý do ở trạng thái **unreported** một cách tường minh. Do đó, việc tái chế worker bình thường có thể lấy lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước (resize) hoàn tất một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng (readiness) và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một `generation` cũ hoặc sai định dạng không thể được cứu vãn bởi một PID dương. Các owner cũ không có `generation` vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner đã cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi bản sao vật lý mang `generation` và biên nhận riêng của nó; một hàng tổng hợp không bao giờ thay thế cho một bản sao không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để hoàn tất báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm trường hợp bản phát hành hiện tại chưa được báo cáo hoặc lịch sử/danh mục không khả dụng; `1` có nghĩa là lệnh thực thi thất bại. Đầu ra JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi bằng chứng khởi chạy bị thiếu hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Inspect installed files** trên hàng Deployment state của stack, hoặc `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem (viewer); thao tác này không bao giờ tự chạy trong quá trình thăm dò trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lần đọc của mình với các quan sát mới từ owner về tiến trình, thời gian bắt đầu và điểm vào (entry point), sau đó băm các kho lưu trữ (archive) được giữ lại và bootstrap hiện tại. Controller đối chiếu mã SHA-256 **và số byte** của archive với mọi manifest dự án phù hợp.

Kết quả sẽ tách biệt bản phát hành nền tảng được giữ lại khỏi các sửa đổi đã cài đặt. Một bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng thái **modified**. Các artifact được tái sử dụng có thể khớp với nhiều bản phát hành: tất cả các ứng viên đều được hiển thị ở dạng mơ hồ (ambiguous). Việc khớp bootstrap chỉ là một phần của kiểm tra cài đặt; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các archive bị thiếu, backend node không được hỗ trợ, build stamp không khả dụng, lỗi danh mục và các thay đổi xảy ra trong lúc kiểm tra đều được báo cáo rõ ràng, thay vì trở thành một kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các sửa đổi, sự mơ hồ hoặc kiểm tra không đầy đủ cũng trả về mã thoát `2`.

Quá trình kiểm tra được giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, tám archive cho mỗi bản cài đặt, 512 MiB cho mỗi archive và 2 GiB dữ liệu archive đầu vào trên mỗi node. Các tiến trình con xử lý archive có thời hạn 10 giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do hết ngân sách thời gian. Các bản cài đặt lớn hơn hoặc thiếu mã nguồn đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hay nội dung archive nào được chấp nhận từ người xem.

Nhãn trung tính **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** có nghĩa là manifest đã ghi nhận kết quả công bố mã nguồn dương tính. **Git: unpublished source** có nghĩa là nó đã ghi nhận kết quả âm tính, bao gồm cả nguồn cục bộ tường minh. **Git: unverified** có nghĩa là trình build không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng mã nguồn, chứ không phải việc thực thi trên localhost, trạng thái tải lên kho artifact hay khả năng truy cập hiện tại của máy chủ Git.

Các bản build mới sẽ truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các ref từ xa được lưu trong cache không thể xác lập việc công bố. Các manifest cũ hơn vẫn giữ quan sát remote-tracking yếu hơn do trình build của chúng tạo ra; việc nâng cấp Console không củng cố hay viết lại các biên nhận đó. Hãy build lại để thu được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để việc nâng cấp không âm thầm làm mất hiệu lực các bản phát hành đã ghim hoặc thao tác rollback.

Các cấu hình được nhập vào vẫn giữ nguyên runtime namespace của chúng. Trạng thái triển khai kết nối namespace đó với cặp project/stack chuẩn tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn giữ trạng thái bất định tường minh; không cần đăng ký thêm dự án nào.

Entry point an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` export `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi động, dừng hoặc triển khai bất cứ gì.

## Định danh phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp hook pnpm được quản lý. Các override `file:` và `link:` tương đối sẽ phân giải từ workspace tiêu thụ trong profile phát triển, bao gồm cả các phụ thuộc bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các archive đã commit.

Gói cục bộ (local bundle) mang theo các gói workspace và các override archive `file:` cục bộ. Nó yêu cầu pnpm cung cấp các override có hiệu lực, xác thực tên gói của từng archive, và ghi lại phiên bản cùng mã SHA-256 vào `BUNDLE.json`. Đích triển khai sẽ cài đặt chính xác các byte đó. Một archive bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại một lần nữa trước khi hoàn tất bundle; việc thay đổi archive trong khi đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và tệp lockfile cũng tham gia vào bộ nhớ đệm build của ứng dụng, bao gồm cả các thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn sử dụng cùng override như các consumer bắc cầu. Các override phiên bản trên registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trực tiếp tại đích; cây thư mục `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, xóa override archive cục bộ, và xác minh việc cài đặt sạch trước khi triển khai.

### Xác minh phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên bản chính xác với mã SHA-512 đã lưu của nhà xuất bản. Một lượt tải lên đã được chấp nhận, một distribution tag và một tarball có thể tải xuống có thể hiển thị tại các thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một cache mới để đi qua cùng chỉ mục như một lần cài đặt thực tế. Nếu lần đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Đối chiếu mã SHA-512 của các byte đã tải xuống với cả giá trị integrity trên registry lẫn biên nhận chuẩn bị. Khi toàn bộ lô khớp hoàn toàn, hãy cập nhật các manifest và lockfile cùng lúc. Giữ mọi ngoại lệ độ tuổi phát hành tối thiểu (minimum-release-age) trong phạm vi một phiên bản gói chính xác đã được xác minh. Chạy hai bản build từ hai bản checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và đích build. Đối chiếu runtime, các archive ứng dụng và tài nguyên tĩnh, sau đó kiểm thử khả năng chấp thuận (admission) của các archive kết quả đối với runtime đích. Các bản đăng ký phát hành đang chạy vẫn tiếp tục tham chiếu đến các digest gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace của dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi động stack từ xa sẽ gán một operation ID cho quá trình cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc bản phát hành đã chọn. Hai stack dùng chung một máy chủ và một tên ứng dụng vẫn có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó phía sau một điều khiển tường minh. Sử dụng **Audit** cho các lần khởi động đã được ghi nhận và **Releases** để xem bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một bản checkout Omnitron nằm cùng cấp (sibling). Trình build bản phát hành tái tạo bố cục tương đối đó bằng các bản clone sạch từ các commit đã ghim. Công cụ của ứng dụng có thể sử dụng cùng cơ chế xác thực này thông qua entry point chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch (planner) từ chối nhiều thư mục gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra rằng các liên kết đã cài đặt và các package manifest có tồn tại. Các phụ thuộc đã xuất bản không cần bố cục sibling-checkout. Không được thay thế bước xác thực này bằng số lượng liên kết được phép: việc thêm một module framework không làm thay đổi tính tái tạo được của một bố cục.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Một bản chứng thực (attestation) ghi lại những gì các probe đã đo được về một release trên một stack được chỉ định. Chỉ riêng việc build thành công không khẳng định được rằng ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` đưa các probe của chính release đó lên node của stack và chạy chúng theo lease triển khai của stack. Dự án tự cung cấp phần cài đặt probe của mình. Daemon ghi lại các kết quả và nguồn gốc (provenance) của mã nguồn probe.

Để gửi một kết quả đã được thu thập sẵn thay thế:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới của bản chứng thực dựa trên lịch sử triển khai. Một lần probe thất bại được ghi lại vẫn là một thất bại; việc lưu kết quả không biến nó thành một gate đạt yêu cầu.

## Di chuyển release giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và giữ thông tin xác thực của nó trong vault. Các lệnh truyền tải sử dụng kho artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull kiểm tra release nhận được trước khi cung cấp nó ở máy cục bộ. `--root <dir>` thay đổi thư mục gốc của release cục bộ. `push --repair` ghi lại các object khi phát hiện kho lưu trữ bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng trên một node build {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy dùng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn trên loopback, hãy cấu hình builder trên máy chủ lưu trữ với endpoint cục bộ của nó. Trên các builder khác, hãy thêm một route SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng cho mỗi lượt truyền tải. CLI, các build job và Console đều sử dụng cùng cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ cho đích đến này. Vô hiệu hóa shell session, agent forwarding, PTY và remote forwarding. Một private key đã mã hóa có thể trỏ tên một mục vault trong `ssh.passphrase`. Trước khi bật route, hãy xác minh dấu vân tay (fingerprint) của máy chủ SSH thông qua quá trình đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập độc lập. Hãy giới hạn phạm vi một writer chỉ vào các object của dự án của nó và chỉ cấp cho reader quyền cần thiết để tải về các release đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã cấu hình. Bước kiểm tra này đọc từ cấu hình. Hãy xác nhận khả năng phân phối thực tế bằng cách xuất bản một release đã kiểm tra, kéo (pull) nó về một máy chủ khác và so sánh mã băm SHA-256 của index. Một route SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra index trên S3. Các endpoint loopback trên các máy khác nhau trỏ tới các dịch vụ riêng biệt trừ khi route đã được cấu hình. Hãy nâng cấp tất cả các client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi index định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp các thông tin xác thực writer độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các bên tiêu thụ. Cấp cho writer quyền conditional PUT và GET trên các object dự án của họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Kiểm chứng quyền truy cập bằng một release thử nghiệm trước khi gán profile làm việc. Một reader phải không thể ghi, một builder phải không thể ghi vào prefix của dự án khác, và một yêu cầu GET ẩn danh tới một index đã biết phải thất bại. So sánh digest của index thực tế và các byte của tệp lưu trữ sau khi pull trên mỗi máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Vô hiệu hóa chuyển tiếp Unix-socket và reverse forwarding, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho từng node và đảm bảo các public key được ủy quyền có thể đọc được bởi tài khoản đó. Xác nhận chính sách `sshd -T -C` hiệu lực và thử nghiệm một đích được phép cùng một đích bị từ chối. Giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với thao tác ghi có điều kiện (conditional writes). Phiên bản MinIO Community image đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi unsigned-trailer giả mạo theo các điều kiện được ghi nhận trong thông báo của nhà cung cấp. Một bucket cô lập và mạng riêng không xác minh chữ ký của yêu cầu. [Thông báo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune chỉ báo cáo những gì nó sẽ xóa. Việc áp dụng prune sẽ bảo vệ các release được nêu trong các bản ghi triển khai mới nhất. Nếu lịch sử đó không khả dụng hoặc một release được ghi nhận không có danh tính, thao tác prune thông thường khi áp dụng sẽ từ chối thực hiện. Cơ chế bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy giữ lại một cách tường minh các artifact phục vụ khôi phục và điều tra các lần triển khai ngoài luồng (out-of-band) trước khi xóa.

Giữ lại một artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó vẫn phải tương thích với schema hiện tại. Xem [Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ của dự án {#project-tool-integration}

Các probe và công cụ tài khoản đặc thù cho ứng dụng thuộc về repository của ứng dụng. Omnitron cung cấp cơ chế truyền tải tới node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Namespace xuất phát từ tên dự án đã đăng ký, chuyển sang chữ hoa và thay thế các dấu câu bằng dấu gạch dưới. Các giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó dùng một tiền tố tùy chỉnh.

Quy ước (contract) này cho phép một ứng dụng riêng tư đóng vai trò là môi trường kiểm thử tích hợp mà không đưa danh tính của nó vào framework.

Các công cụ TypeScript phía operator có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là một entry point cho server/CLI: hãy giữ nó tách khỏi các bundle trình duyệt và để daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. CLI thông thường và các Pipeline trên Console vẫn là giao diện để chạy và theo dõi các lần triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị xong (staging) một bản build. Để biết liệu nó có đồng thời kích hoạt ứng dụng dự kiến hay không, hãy kiểm tra riêng biệt target đã lưu và biên nhận thực thi (execution receipt). Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải route dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện không có cơ chế thử lại hay phụ thuộc. Target ràng buộc dự án, stack, node ID, commit của operator, revision và digest của artifact. Node phải khớp với bước đó. |
| Đây có phải yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID của lượt chạy và Pipeline, revision định nghĩa kỳ vọng, target và review digest tùy chọn. Một lượt chạy có tham số hóa không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu trạng thái thành công cho lượt chạy và bước Xec đơn lẻ đó, mã thoát bằng 0 và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` khớp tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi (scoped discovery). Nó loại bỏ các hàng không liên quan từ các controller cũ vốn bỏ qua phạm vi. Một route đã lưu không cấp bất kỳ quyền hạn nào. Đối với trạng thái tiến trình hiện tại, hãy theo dõi [release đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit đã ghim của dự án và runtime |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra chi tiết các commit, gate và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một release đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm ảnh hưởng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng được định danh theo phiên bản gói và mã băm tạo tác (artifact digest). Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Nếu truyền tải, xác thực tệp lưu trữ hoặc kiểm tra đích thất bại, các tệp ứng dụng hiện có vẫn được giữ nguyên. Các bản phát hành đã kiểm định không bao giờ cài đặt gói khi vừa nhận được. Đường dẫn gói phát triển cũ tường minh có các bước kiểm tra cài đặt và engine riêng; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm định bị từ chối.

Biên lai cài đặt ghi lại SDK và payload ứng dụng nguyên vẹn, danh tính bên tạo và bên sử dụng, đích thực thi chính xác và ràng buộc chủ sở hữu vật lý. Việc tái sử dụng biên lai của một chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó trùng khớp. Bước chuẩn bị không đánh giá module ứng dụng. Một mục đã cài đặt phải vượt qua bước kiểm tra biên lai trước khi thực hiện tự kiểm tra khởi động (bootstrap introspection) hoặc chạy script; biên lai bị thiếu hoặc bị chỉnh sửa không thể âm thầm biến nó thành một ứng dụng phát triển.

Đối với mỗi nút, tất cả tạo tác được chọn phải cài đặt và di trú (migrate) thành công trước khi xuất bản các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, không có ứng viên nào trên nút đó được kích hoạt. Các bước di trú thành công trước đó có thể đã được xác nhận (commit): đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi lược đồ tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình xuất bản bảo toàn định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp máy chủ tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử. Một ảnh chụp đăng ký riêng tư trên nút hỗ trợ khôi phục cấu hình trước đó sau khi xuất bản hoặc đăng ký thất bại. Quá trình xuất bản nhiều tệp có thể bị gián đoạn; bước kiểm tra tiền điều kiện nâng cấp máy chủ sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được hoàn tác; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Xây dựng trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã xuất bản của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt đối tượng `publishedSource` dưới `builder` trong một chính sách riêng tư tách biệt. Nó nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đang checkout, tham chiếu nhánh cục bộ và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác kế thừa từ A. Tham chiếu theo dõi từ xa cục bộ và nhánh được remote công bố đều phải trỏ đến B. |
| `remoteSha256` | SHA-256 dạng chữ thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành xây dựng một ảnh chụp sạch từ tham chiếu theo dõi đã được xác minh, giữ nguyên bản checkout đã đăng ký và các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối đều sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho các bước rà soát, chuẩn bị, kích hoạt và đối soát sau khi bị mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên lai của nó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với bàn giao backend, hãy xác minh riêng mọi [biên lai gắn kết lịch sử](./backend-handoff.md#historical-mounts).

### Dàn dựng gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với một gateway trực tiếp, hãy yêu cầu dàn dựng (staging) trong lần phân phối Files **đầu tiên**. Từ một bản checkout bộ điều khiển đã dựng sẵn với chính sách ứng dụng đã được rà soát, hãy dừng ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động trực tiếp. Một bản chuẩn bị hiện có sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển tiếp `preserve` kiểm tra hạ tầng đang chạy cùng các cây nguồn và đích đã được rà soát. Quá trình quay lại cũng kiểm tra thế hệ (generation) đã chọn.

Nếu bản phát hành thay đổi một module OpenResty hiện có, cả hai bên ngang hàng phải hỗ trợ `--stage-gateway-lua`. Hãy đưa tùy chọn này vào cùng với `--stage-direct-gateway` ở lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644` được phép thay đổi trong cây đã gắn kết. Thư mục phải tiếp tục được gắn kết ở chế độ chỉ đọc trong cùng container gateway.

Trong khoảng dừng được giữ lại, bên nhận xác minh các byte đã gắn kết, kiểm thử cấu hình và cho phép tải lại một lần sau khi xác thực. Nó phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình chính (master). Nếu thiếu phản hồi hoặc các worker bị trôi lệch, hãy giữ lại cả hai bản dựng, bản ghi dừng và nhật ký của bên nhận. Đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu một lần tải lên gateway trực tiếp bị từ chối trước khi xuất bản, CLI bên nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và bảo toàn nhật ký bên nhận mà không sửa đổi bộ chọn đang chạy hay các ứng dụng đang hoạt động. Cả bộ điều khiển và CLI bên nhận đều có thể rà soát một lần thử lại chỉ dành cho nội dung tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi rà soát và thử lại; Xec sẽ khôi phục các đầu vào dàn dựng ban đầu từ nhật ký chuẩn bị. Bước rà soát xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang chạy và bằng chứng từ chối (giao thức 1 kiểm tra một bản tải lên bị từ chối còn nguyên vẹn khớp kích thước tệp lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối có kiểu). Việc thử lại chỉ dàn dựng cây tĩnh mà không cài đặt lại ứng dụng, chuyển bộ chọn hoặc tải lại gateway.

Đối với một stack cây làm việc cục bộ với các container được bảo toàn, hãy xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để rà soát và chứng thực một thay đổi `lua/*.lua` cục bộ dựa trên các commit Git và các tệp đang gắn kết trực tiếp.

`omnitron fleet publish-assets` lưu giữ riêng các tài nguyên công khai bất biến. Chọn một ID nút hoặc `--local` và cung cấp `--request` cùng với chủ sở hữu và các bảng kiểm kê nguồn đã ghim. Biên lai báo cáo số tệp được thêm mới và tái sử dụng. Điều này giúp giữ các chunk băm cũ luôn khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh bên nhận ẩn chạy dưới tài khoản dịch vụ đã đăng ký với các bộ mô tả tệp lưu trữ riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi xuất bản: `omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền phát và xác thực tệp lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra chỉ đọc bằng chứng từ chối, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản xuất bản đã được phê duyệt. Hãy chạy quy trình triển khai đã được rà soát thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước một đợt nâng cấp daemon có kiểm soát, Omnitron so sánh bảng kiểm kê đang phục vụ với cấu hình mà một daemon mới sẽ tải từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ lỗi thời sẽ khiến bước kiểm tra tiền điều kiện thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được tách nhánh (fork) sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp Systemd bảo toàn ràng buộc runtime đã ghi nhận của unit. Các bước kiểm tra tình trạng riêng của từng ứng dụng phải đạt sau khi khôi phục.

Các nút mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên phạm vi toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc trình giám sát được giới hạn phạm vi tường minh khi nâng cấp một máy chủ đang chạy phần mềm khác.
