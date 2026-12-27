---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu các lệnh theo tác vụ, kiểm tra những gì một bản đánh giá cho phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build, cấu hình và migration cục bộ
thực thi trong tiến trình CLI; các migration của ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu bằng các kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần xem |
| --- | --- |
| Mã nào đã phát hành yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh gói và Git commit trong từng hàng backend, owner và guardian. Việc chuyển giao backend có thể khiến các vai trò khác vẫn ở bản build trước đó. |
| Dữ liệu quan sát có mới không? | Kiểm tra **Owner RPC**, độ tuổi của quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng terminal của bạn và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang có nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận tình trạng sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy xem `not reported` là thiếu bằng chứng. Để tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng các thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này
chỉ định dạng các lệnh chỉ đọc. Các tên chỉ lưu lại trong trình duyệt của bạn.
Tự chạy lệnh kết quả đối với controller mong muốn.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu bằng một ảnh chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình đó. Thay `reports` và `dev` bằng dự án và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một bản thay thế có thể trực tuyến giữa hai lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Việc thay đổi danh tính
sẽ bắt đầu một cặp quan sát mới. Nếu hết thời gian chờ, stack sẽ không bị thay đổi.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi đã lên kế hoạch](#stack-management)
trước khi quyết định khởi động. Đối với việc truyền tải từ xa, hãy so sánh thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Đầu ra JSON cho máy đọc; tắt spinner và định dạng màu  |
| `--version`                               | In ra phiên bản CLI                                    |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước
khi tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và các bí danh.

Một lệnh JSON đã khai báo nhưng trả về mà không có kết quả sẽ báo lỗi
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra
của chúng và xả hết stdout và stderr trước khi thoát, nhờ vậy các bản xuất nhật ký lớn vẫn nguyên vẹn
khi được pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON và trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Build của controller** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Kiểm duyệt bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topology** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Vòng đời ứng dụng** | `start`, `stop`, `restart`, `reload` |
| **Thông tin** | `list` (bí danh `ls`), `status`, `config`, `init` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán** | `doctor`, `inspect`, `exec`, `env` |
| **Lược đồ cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Điều khiển từ xa** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [triển khai hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Bí mật** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Triển khai** | `deploy app`, `deploy build`, `rollback` |
| **Hạ tầng** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipeline** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Sao lưu** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Quyền truy cập** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` thu thập tường minh các khai báo phụ thuộc
khởi tạo trong SQLite riêng tư mà không cần khởi động ứng dụng. Lệnh yêu cầu quyền quản trị viên,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi
vẫn giữ lại siêu dữ liệu thành công gần nhất. Người xem vẫn có thể đọc đồ thị.
Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời gian nguồn/thu thập và
cảnh báo độ phủ bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` đọc vị trí đặt đã cấu hình, mong muốn và quan sát được.
`export` xuất ra JSON di động; `draft <project> <stack> <file>` lưu một bản nháp
được bảo vệ theo phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy
migration. Xem [đánh giá, quyền hạn và giới hạn topology](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn một cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu của daemon.
`up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` hoàn tác một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Lệnh `up` và `down` trực tiếp yêu cầu bản cài đặt độc lập. Đối với thay đổi lược đồ controller theo cụm, hãy sử dụng quy trình lược đồ backend đã được xem xét. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo liệu daemon đang chạy có hỗ trợ thực thi ở chế độ thường trú hay không. `backend upgrade <sealed-dist> --check` xác thực một bản ứng viên và artifact rollback. Khi không có `--check`, lệnh này chỉ thay thế một backend ở chế độ thường trú. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi cho ngừng hoạt động; `backend recover <checkpoint>` từ chối chiếm quyền của một backend đang chạy không liên quan; lệnh có thể đối soát một bản kế nhiệm đã xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một lần kích hoạt bị gián đoạn khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend. Đối với bản cài đặt người dùng được quản lý trên macOS có nguồn chuẩn bị đã khôi phục đã công bố chứng chỉ sẵn sàng rồi thoát ở trạng thái giữ `unconfirmed`, hãy chạy `omnitron --json backend recover --certified-source --check` để kiểm tra bản ghi đã chứng nhận và `omnitron --json backend recover --certified-source --review <sha256>` để cấp phép tiếp tục trên cùng bản phát hành mà không kết hợp với đối số checkpoint hoặc các cờ khôi phục khác. Việc truyền `--review` cùng với checkpoint theo vị trí sẽ bị từ chối để thao tác kiểm tra không thể vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào vùng lưu trữ vĩnh viễn mà chưa kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của bản cài đặt đó. `omnitron backend select <sha256>` chọn một bản phát hành đã cài đặt chỉ khi backend và execution owner đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này chốt lựa chọn sau khi sẵn sàng và giữ lại bản rollback. Trình khởi chạy ổn định nằm tại `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ bootstrap quản lý riêng cho việc khôi phục. Nếu một bản cập nhật trước đó để trình khởi chạy ở một bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Lệnh này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Nó không chọn một backend khác hay khởi động lại dịch vụ hoặc ứng dụng, và sẽ từ chối một lần kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ quá trình tiếp nhận artifact backend; các lần khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối với instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả xác định các bản phát hành hiện tại và được đề xuất cùng phạm vi di trú (migration). Bạn có thể chạy bước kiểm tra này khi các ứng dụng đang trực tuyến. Quá trình lựa chọn lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ sổ đăng ký di trú SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và những bản cài đặt chưa có vai trò được quản lý đã được chứng minh sẽ so sánh cả hai sổ đăng ký. Các di trú worker bị thay đổi đòi hỏi một bước chuyển đổi dữ liệu riêng biệt. Một kiểm tra lựa chọn nguội (cold-selection) thành công không xác lập khả năng tương thích với owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc xem xét backend nóng (warm backend review) yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã xem xét, digest cấu hình và các lượt sao lưu chính xác. Việc áp dụng chỉ có thể hủy những lượt thuộc quyền sở hữu đó thông qua các bản sửa đổi nhật ký (journal revision) của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi cho ngừng hoạt động; việc xem xét không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển đổi. Một lần nâng cấp độc lập sẽ thực hiện bước tiếp nhận mới ngay trong lệnh đó; một lệnh `--check` riêng lẻ chỉ là kiểm tra, không phải phê duyệt lâu dài. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã xem xét của chúng xuyên suốt các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó trong khi vẫn giữ lại execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các phần bổ sung tương thích đã được xem xét rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa di trú dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu đúng kế hoạch đã áp dụng đó cho việc nâng cấp hoặc rollback giữa hai bản phát hành đóng gói (sealed release) của nó. Các cầu nối cũ, định nghĩa bị thay đổi, cơ sở dữ liệu lạ và chuyển đổi schema cục bộ trên node đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` tiếp nhận một lựa chọn nguội sau khi đã áp dụng một phần mở rộng master. Lệnh này kiểm tra biên nhận đã công bố riêng tư, các bản phát hành đóng gói gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử di trú. Một bản ứng viên sau đó phải có cùng cây di trú master và node chính xác như đích của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng di trú cũng không phê duyệt một phần mở rộng mới. Việc lựa chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi còn thao tác khác chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời đã khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi một bước chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo các năng lực này.

### Khôi phục sau sự cố sập execution-owner {#recover-after-an-execution-owner-crash}

Một lần thoát bất thường của owner có thể để lại các tiến trình ứng dụng đang chạy. Một owner mới không thể tiếp nhận các handle tiến trình gốc (native) của chúng, và quá trình khởi động thông thường sẽ từ chối một biên nhận thoát bất thường trên cùng phiên khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải và rollback theo từng node trước khi dừng các ứng dụng còn sống.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` đóng dấu (seal) một kế hoạch khôi phục riêng tư. Cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu đã ghi nhận trước sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch ràng buộc vòng đời tiến trình, phiên khởi động máy chủ, các dịch vụ đã cấu hình, nhật ký controller và biên nhận owner thoát bất thường. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại miền launchd, phiên khởi động gốc, các tiến trình con cháu đã quan sát và các nhóm tiến trình được giữ lại của chúng. Lệnh chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ và không gửi tín hiệu tới ứng dụng. Các kế hoạch đã thay đổi hoặc kế hoạch cũ chưa được niêm phong yêu cầu phải chuẩn bị lại từ đầu.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình phải đã dừng, các nhóm sở hữu được quan sát phải trống, mọi vòng đời đã ghi nhận đều đã kết thúc và các socket thực thi không còn trong nhân hệ điều hành. Các quan sát không rõ hoặc không đầy đủ, cấu hình, nhật ký, phiên khởi động hoặc kế hoạch bị thay đổi sẽ từ chối khôi phục. Chỉ một socket owner cũ đã được chứng minh mới có thể bị xóa. Biên nhận thoát bất thường gốc được lưu trữ lại; nó không bao giờ bị sửa đổi để tuyên bố rằng đã tắt sạch.

Trên macOS, bằng chứng này bao phủ các danh tính được cung cấp, các tiến trình con cháu đã quan sát và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách rời và đổi tiến trình cha (reparented) mà chưa từng được ghi nhận trong nhóm đó không thể được phát hiện một cách đáng tin cậy. Hãy đưa vào các tiến trình con cháu đã được ghi nhận độc lập và kiểm toán quá trình rút tải; không coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Tất cả các quan sát gốc `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, được chia sẻ với bước kiểm tra vòng đời tiến trình. Văn bản `kern.boottime` trước đây có thể bị trôi lệch trong khi cùng một nhân hệ điều hành vẫn đang chạy; dấu thời gian thay đổi không bao giờ chứng minh rằng máy đã khởi động lại. Một biên nhận cũ bị bẩn cần được đối soát tường minh ngay cả khi văn bản của nó khác đi. Một kế hoạch mới ràng buộc UUID hiện tại trong khi vẫn giữ nguyên toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện để khởi động bình thường. Các danh tính trình ghi nhật ký (log-writer) cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận trong khi PID của chúng còn sống; chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi đã xác lập cái chết ở mức gốc.

Một owner thay thế tương thích tiêu thụ xác nhận (acknowledgment) một lần duy nhất dưới khóa của nhân hệ điều hành trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc của mình. Node giữ lại file descriptor đang khóa sau khi trình trợ giúp thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin tưởng vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi quá trình công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi các xung đột ngẫu nhiên (race) và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục lại sau khi một bản thay thế đã hoàn tất một lần tắt thực sự sạch. Không hứa hẹn rollback về tệp nhị phân cũ một cách vô điều kiện sau một sự cố sập owner khác. Việc tự động tiếp nhận các tiến trình mồ côi (orphan) không được triển khai.

Xem [các yêu cầu, quá trình chuyển đổi đầu tiên và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` phụ trách xác minh artifact gốc (native). `omnitron runtime update` phụ trách quá trình chuyển đổi đã được rà soát đối với trình giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích của máy chủ mà không thực thi bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi lại bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Cung cấp digest cũng sẽ kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một bản ứng viên đang phục vụ được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác nào |
| `omnitron runtime update recover <digest>` | Giải phóng quá trình tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau một lần chuyển đổi tiến trình |

Để theo dõi tiến trình trong khi cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon đang tắt hoặc bản ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn.
Để lấy đường dẫn thực thi đã xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi, các điều kiện sẵn sàng và các giới hạn khôi phục được trả về trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau một phản hồi bị gián đoạn; không
lặp lại một thao tác không chắc chắn. Nếu bản ứng viên đã phục vụ đúng trạng thái được
rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục cache phải là thư mục riêng tư của người dùng hiện tại. Xec tái sử dụng một runtime
đã xác minh cho cùng một commit và trình tạo Node gốc; một bản checkout đã thay đổi đòi hỏi
một lần chuẩn bị mới. Trong bản checkout phát triển, nó cũng tự phát hiện bản dựng phát
hành cục bộ đã hoàn tất cho chính xác commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi dùng mà không cần dựng lại, sao chép kho lưu trữ hay
gửi yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm
quay về một bản dựng khác. Quá trình chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** bước chuẩn bị máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của mục tiêu đã xác minh. Việc tái sử dụng kiểm tra danh tính, quyền,
quyền sở hữu và thời gian thay đổi của từng mục mà không cần đọc lại cùng nội dung. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục lại các byte cũ không thể làm nó có hiệu lực trở lại.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn và
SHA-256 đã tuần tự hóa không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt xả
dữ liệu xuống đĩa (flush) tối đa 16 tệp thông thường cùng lúc, sau đó mới đến các thư mục sau các phần tử con của chúng. Mỗi
giai đoạn đều chờ các thao tác I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt
chỉ công bố sau khi xác minh và đảm bảo tính bền vững thành công. Các giới hạn này giúp giảm
công việc tuần tự mà không làm thay đổi cơ chế sao lưu, trạng thái đang chạy hoặc điều kiện tiếp nhận rollback.

Trong các bản dựng kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
dựng tạm thời. Hãy giữ nguyên `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã
đăng ký, lần thử xóa gần nhất và bất kỳ lỗi nào. Sau khi bị gián đoạn, chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Worker sẽ kiểm tra danh tính của
thư mục và khóa dựng (build lock) trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn khả dụng trong suốt quá trình dọn dẹp.

Bước chuẩn bị chỉ đọc đối với công việc đang chạy. Kế hoạch của nó nêu rõ chính xác các
lần thử sao lưu thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các lần khôi phục,
kết quả không xác định và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn chặn
việc tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Tình trạng sức khỏe (health) của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu xuyên suốt quá trình
xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi
tiến trình; kế hoạch đã rà soát không bị thay thế bằng một mức cơ sở yếu hơn. Riêng việc cải thiện
sức khỏe vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Điều này không làm cho việc luân chuyển worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Bản chụp khởi động lại riêng tư giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh ý định
khởi động lại của nó chỉ loại trừ các dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa
giống hệt nhau không làm mất hiệu lực kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn bản phát hành và danh tính chủ sở hữu/tài nguyên kiểm kê vẫn bị ràng buộc.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, trình theo dõi mã nguồn, các định nghĩa
khởi chạy được giữ lại, Console và các container gốc trong cùng một thời hạn 15 phút.
Một quan sát về khởi động hoặc sẵn sàng đang chờ xử lý một cách tường minh có thể ổn định trong hạn mức
thời gian đó. Ý định thay đổi hoặc quyền sở hữu từ bên ngoài sẽ bị từ chối ngay lập tức. Một lần đọc bị mất hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một bản ứng viên
có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát trạng thái phục vụ hoàn chỉnh,
hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động không chắc chắn.

Một CLI được dựng với `af43c7e3` báo cáo hạn mức thời gian đã hết hạn trong `details.timeoutMs`.
Khi một hệ thống con cung cấp một quan sát đang chờ, `details.lastObservation`
xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo. Lý do tương tự xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console`
có thể xác định một lần công bố Console đang chờ. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước hết ghi nhận trạng thái `draining`. Trong các bản dựng chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản dựng được gắn kết (mounted build) của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
bắt đầu và kết thúc cấp phát trong `consoleAllocation.target`. Khi Console cũ
giải phóng địa chỉ của nó, bộ điều khiển sẽ khởi động chính container đó và đọc
dấu bản dựng (build stamp) của nó qua HTTP. Phản hồi Docker bị mất được đối soát dựa trên ID đã ghi lại.

Trên một máy macOS chạy `d52ccdde`, launchd có thể dừng dịch vụ xong
trong khi container nginx ban đầu của nó vẫn giữ tên và cổng của Console. Trong
trường hợp đó, quá trình cập nhật báo lỗi `The canonical Console belongs to another
allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự có thể chặn quá trình khôi phục
trên bản dựng này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản dựng đang được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Giữ nguyên container hiện có và cấu hình của nó
cho đến khi danh tính đang phục vụ được xác lập.

Trình điều phối được dựng với `d1068168` sẽ xác minh container nào đang giữ
tên công khai sau khi tắt dưới sự giám sát. Nó giải phóng bản tiền nhiệm đã rà soát
theo đầy đủ Docker ID của nó trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi (retirement receipt) đó. Một
container khác tại tên công khai sẽ chặn thao tác. Việc kiểm tra lại một cấp phát đã sẵn sàng
sẽ giữ nguyên thời điểm lần đầu nó trở nên sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy các lần thử chưa hoàn tất
được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ được quan sát mà không
phát lại nó. Sau đó bộ điều khiển yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
đòi hỏi một lần rà soát mới. Bộ điều khiển đang phục vụ quảng bá
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng tồn tại xuyên qua quá trình thay thế backend: bộ điều khiển mới đọc cùng một biên nhận
cập nhật gốc trước khi khôi phục các lịch trình và tiếp nhận các tác động sao lưu. Các lịch trình
đã lưu sẽ tiếp tục chạy sau khi `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong khi bị giữ, một trình quan sát có phạm vi đơn lẻ sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè
lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường
`admission` dạng JSON của nó bao gồm digest/giai đoạn cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật giải phóng trạng thái tạm dừng của chính nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Việc mất xác nhận giải phóng
sẽ để lại `draining` trong biên nhận. Việc khôi phục giai đoạn đó chỉ
giải phóng quyền tiếp nhận của cùng kế hoạch đó mà không dừng hay khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend rollback cũng phải hỗ trợ khởi động stack đã rà soát, trừ khi mọi stack
đều đã có chính xác bản rà soát bảo toàn hạ tầng đã lưu. Việc cài đặt một bản ứng viên
mới không bổ sung năng lực này vào runtime trước đó. Đối với bản cài đặt cũ hơn,
trước tiên hãy kiểm tra một lần chuyển đổi chỉ dành cho backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend bảo toàn chủ sở hữu và các ứng dụng; kế hoạch cục bộ
tiếp theo bao quát việc khởi động lại chúng và giữ lại backend đã nâng cấp cho việc rollback chủ sở hữu.
Xem [bàn giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo chương trình nhập `verifyRuntimeArtifact` hoặc `inspectRuntimeArtifact`
từ `@omnitron-dev/omnitron/runtime-artifact`. Hàm sau trả về một phép kiểm tra
`assertUnchanged()` cho một bản chụp hệ thống tệp đã xác minh. Một bản chụp bị thay đổi
sẽ làm mất hiệu lực bằng chứng; nó không phải là sự cho phép bền vững để thực thi hoặc kích hoạt.

## Truy vết quá trình triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu release ID và bên nhận với thao tác bạn đang theo dõi. Quá trình truyền tải hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và trạng thái sức khỏe của từng generation trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi ra một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit dự án và framework đã ghim. Hãy xem xét tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Giữ riêng tư đầu ra này. Dùng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy app registry đã được xem xét trên bản sao riêng tư đó. |
| Kiểm thử hoàn tác sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với release hoàn tác, commit kiểm dò và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra điều kiện tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo xem đích đến có chấp nhận release này hay không. Xem xét các tác nhân chặn trước khi dừng bất kỳ thành phần nào. |

### Khôi phục phản hồi bị thất lạc {#recover-a-lost-reply}

Trước tiên hãy kiểm tra lượt chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết bên nhận đã hành động hay chưa.

- Đối với một release đã chọn, **xác nhận các generation đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, bản băm digest `--manifest` và `--node-id` ban đầu. Thao tác này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao khác.
- Đối với thao tác dừng hoàn toàn, **xác nhận thao tác gốc** bằng `omnitron stack confirm-stop <project> <stack>`. Đối chiếu `--operation`, `--source-node` và `--source-host` với lệnh dừng đã được xem xét.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng đã bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với một trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Lưu giữ kết quả quan sát và xác minh bằng chứng của host cũng như quá trình khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` xem xét trình cài đặt đã dừng hẳn và lease của nó. Chỉ thu hồi lease đã được xem xét trên instance đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ nền. Tự động phát hiện `omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ thư mục cha nào.

| Tùy chọn | Tác dụng |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | Đường dẫn chỉ định tới `omnitron.config.ts` |
| `-p, --project <name>` | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD) |
| `-f, --foreground` | Chạy daemon gắn với terminal hoặc supervisor |
| `--no-infra` | Bỏ qua việc cấp phát hạ tầng Docker |
| `--no-watch` | Tắt theo dõi tệp trên toàn daemon |
| `--master` | Lần chạy đầu: cấu hình làm master trong cụm |
| `--slave [host:port]` | Lần chạy đầu: cấu hình làm slave; tùy chọn địa chỉ master |
| `--webapp` / `--no-webapp` | Bật/tắt tự động khởi chạy giao diện Console UI |

Khởi động ở chế độ foreground sẽ trao quyền điều khiển cho vòng đời daemon chứ không trả về trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan xử lý việc tắt tiến trình này. Nếu daemon đang chạy sẵn, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và trả về mà không khởi chạy bộ điều khiển thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng tuần tự mọi dự án, stack và container hạ tầng.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ, năng lực builder đã cấu hình, các job đang chạy và đang chờ trong hàng đợi, cũng như hỗ trợ xuất bản lên kho lưu trữ dùng chung. Dùng `--json` trong pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Liệt kê các job của bộ điều khiển, có thể giới hạn theo một dự án cụ thể. Dùng `--json` trong agent hoặc CI client.

### `omnitron release job` {#omnitron-release-job}

Đọc thông tin một job theo ID. Dùng `--follow` để theo dõi các giai đoạn cho đến khi hoàn tất.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Hủy job đang chờ trong hàng đợi hoặc đang thực thi được chỉ định. Các dự án khác vẫn giữ nguyên slot của chúng.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Kiểm tra điều kiện tiếp nhận cho một dự án, stack và release ID được chỉ định. Lệnh này dùng cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Mã thoát khác 0 nếu bị từ chối.

### `omnitron ping` {#omnitron-ping}

Kiểm tra xem daemon còn hoạt động hay không. Mã thoát `0` = đang chạy, khác 0 = đã dừng.

### `omnitron kill` {#omnitron-kill}

Buộc dừng ngay tiến trình daemon. Chỉ sử dụng khi `down` không phản hồi.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident, owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, nên sự cố của nó có thể làm gián đoạn chúng. Giám sát ở cấp hệ điều hành và giám sát ứng dụng có các trách nhiệm tách biệt nhau.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron service install` | Đăng ký giám sát với hệ điều hành; chế độ resident yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng các tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên trách xuất bản bản ghi giám sát đã kiểm tra của mình và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ xem xét, cài đặt hoặc khởi động cặp dịch vụ systemd chuyên trách. Việc cài đặt và khởi động yêu cầu bản xem xét khớp chính xác. |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và trạng thái được báo cáo |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho sealed runtime đã chọn. `--owner-runtime` chọn một owner khác đã được cài đặt và xác minh theo mã SHA-256 đầy đủ của nó. Tệp thực thi gốc và các capability được khai báo của nó phải đáp ứng yêu cầu của backend đã chọn. Hãy cài đặt với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau khi tắt theo kế hoạch đã xem xét. Lặp lại `service install --prepare` trong khi đang dừng để xem xét các vai trò đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc cùng một instance, thư mục thực thi, phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn nguyên vẹn, bao gồm cả các secret không có mặt trong shell hiện tại. Các bản ghi đã lưu không hợp lệ sẽ từ chối quá trình chuẩn bị. Việc cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác runtime và yêu cầu các tiến trình phải dừng cũng như các dịch vụ gốc phải ở trạng thái tĩnh; chỉ riêng việc thiếu PID là không đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hay nâng cấp capability của owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên owner hiện tại.

| Nền tảng | Tệp được ghi ra |
| -------- | --------------- |
| macOS | LaunchAgent tại `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | systemd user unit tại `~/.config/systemd/user/omnitron-daemon.service` |

**Việc khởi động lại chỉ áp dụng khi gặp sự cố (crash-only)**, nên `up` và `down` vẫn giữ nguyên ý nghĩa ban đầu. Một lệnh `omnitron down` dừng tuần tự sẽ thoát với mã 0 và giữ nguyên trạng thái dừng; sự cố sập tiến trình hoặc tín hiệu `SIGKILL` sẽ thoát bất thường và được khởi động lại tự động (`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure` trên systemd). Việc cài đặt dịch vụ không làm mất đi tác dụng của lệnh `down`.

Ở chế độ coupled, supervisor chạy cùng tệp `daemon-entry.js` mà `omnitron up` fork — một nhánh mã daemon với hai trình khởi chạy — và điểm đầu vào đó giữ cơ chế bảo vệ PID đơn thực thể (single-instance), vì vậy cả hai không bao giờ có thể cùng bind một lúc.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới
các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt package đã được sửa chữa sẽ được
phân giải lại ngay cả khi các tệp mã nguồn ứng dụng không thay đổi. CLI và RPC
chỉ báo cáo thành công cho các ứng dụng đã được xác nhận trực tuyến; hãy kiểm tra quá trình khởi chạy thất bại hoặc
đang tiến hành trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace tiêu thụ và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Build SDK, khởi động một working tree cục bộ đang dừng trên hạ tầng đã được xem xét và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần duy nhất. |
| `omnitron sdk status [--stack <name>]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh đầu ra SDK và các thế hệ owner hiện tại của nó với các biên nhận làm mới đã ghi nhận. Hỗ trợ tùy chọn toàn cục `--json`. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần một snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại snapshot trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, xem xét các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã xem xét và giữ lại lần thử không chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry` | Khôi phục bản cài đặt registry đã đóng băng |
| `omnitron sdk vendored` | Khôi phục các bản lưu trữ SDK đã commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các package bắc cầu của chúng |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK và liên kết phụ thuộc được giữ lại mà không cần build lại hay cài đặt |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển chỉ có phạm vi cục bộ trên máy.
Trình theo dõi chạy ở tiền cảnh (foreground) của `sdk dev`; việc lưu lựa chọn không
tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi được giữ lại với quyền sở hữu tệp đã được xác minh và các ứng dụng mã nguồn
đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Lệnh
từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi nhận
trước khi quá trình build hoặc cài đặt bị gián đoạn. Quá trình khôi phục phục hồi các byte và liên kết; nó
không khởi động lại ứng dụng hay chứng nhận trạng thái sẵn sàng của chúng. Hãy kiểm tra `sdk status`
và trạng thái stack đã được xem xét trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào build Turbo hiện tại,
native Node producer và các digest đầu ra. Lệnh chỉ báo cáo bản build hiện tại
khi chúng khớp với checkpoint build đã lưu. Mã nguồn hoặc phụ thuộc thay đổi, một bản build
chưa hoàn tất hoặc một checkpoint cũ hơn đòi hỏi phải chạy `sdk dev` để build lại; việc kiểm tra
không bao giờ cài đặt, build hoặc khởi động lại ứng dụng.

Tính năng theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục và tệp dùng chung được theo dõi tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định xem một thay đổi có yêu cầu build hay không. Hãy khai báo các đầu vào build trong Turbo, bao gồm các generator và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi rõ ràng. Các thao tác lưu nguyên tử (atomic save) được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong lúc đang build sẽ được xử lý sau đó. Đầu ra được tạo và các phụ thuộc đã cài đặt không kích hoạt vòng lặp build lại. Việc hủy bỏ sẽ đóng các trình theo dõi và chờ bản build đang chạy hoàn tất ổn định.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* (project) là một kho lưu trữ với nhiều stack được đặt tên. Đăng ký kho lưu trữ
một lần; các cấu hình trong thư mục con sẽ đóng góp các stack cho owner đó. Xem
[dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một kho lưu trữ một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ lại namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành một bản đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phụ thuộc đã cấu hình và cảnh báo độ bao phủ; hỗ trợ tùy chọn toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét phần khởi tạo (bootstrap) của các ứng dụng và báo cáo yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong một dự án (các giá trị phổ biến: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack>` | Trạng thái theo từng ứng dụng trong stack |
| `omnitron stack progress <project> [stack]` | Kết quả quan sát truyền tải từ xa mới nhất theo từng stack, nút và ứng dụng, bao gồm mã thao tác và mã bản phát hành nếu có |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết chỉ đọc và các thay đổi dự kiến trước khi khởi chạy |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Quản trị viên xem trước hoặc xác nhận [các quan sát container được giữ lại](#revalidate-local). Giữ nguyên trạng thái đang dừng hoặc đang chạy của ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Quản trị viên xem trước hoặc xác nhận thao tác [tải lại mô-đun Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy có các container được giữ lại. |
| `omnitron stack prepare-release <project> <stack> <release>` | Tải bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận đích và chuẩn bị sẵn các tệp lưu trữ trên một stack cục bộ |
| `omnitron stack start <project> <stack> [--release <id>]` | Khởi chạy stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi chạy sau sẽ tái sử dụng nó. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi chạy một stack cục bộ đã dừng từ mã nguồn đã đăng ký và xóa lựa chọn bản phát hành của nó. Các stack chỉ hỗ trợ bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Khôi phục bản phát hành được giữ lại trên các nút trong một lần dừng cụm đã xác nhận. Kết quả một phần hoặc chưa được xác nhận sẽ trả về mã thoát khác 0. Kiểm tra từng nút trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Chế độ mặc định dừng ứng dụng và container, giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng đồng thời giữ nguyên container và quyền sở hữu. Sử dụng cùng chế độ và chuỗi digest khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết môi trường chạy (các container, cổng) |

Thao tác dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động khôi phục ứng dụng và giữ nguyên bản phát hành đã chọn. Việc khởi động lại backend hoặc tiến trình sở hữu sẽ không tự động khởi chạy lại ứng dụng; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, quy trình rà soát, hàng rào thực thi và biên nhận theo từng nút. Một nút từ xa phiên bản cũ không thể xác nhận việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận phương án dự phòng mang tính phá hủy. Xem [các thao tác dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu chính các container đó khỏe mạnh trở lại nhưng thế hệ quan sát của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy. Điều này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một phần cấp phát được giữ lại và một phê duyệt khởi động bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

Đối chiếu dự án, stack, các mã container và những thay đổi trong bản xem trước. Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác động của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực hiện hành. |
| Chỉ có quan sát gốc khác đi | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái lập lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Phiên khởi chạy đã lưu vẫn giữ nguyên. |

Nếu quá trình khởi động cần được rà soát riêng, hãy kiểm tra bằng lệnh `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác giá trị `data.digest` vào `omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại các container một lần nữa. Container thay thế hoặc sự thay đổi về chủ sở hữu, cấu hình hay liên kết ingress sẽ chặn việc xác nhận. Không bước nào trong số này khởi chạy ứng dụng, cấp phát container, chọn bản phát hành hay chạy migration.

### Tải lại mô-đun Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập và có container gateway được giữ lại, quản trị viên có thể rà soát và tải lại một tệp `lua/*.lua` hiện có (quyền `0644`) đã thay đổi giữa hai commit Git 40 ký tự phân biệt mà không cần dừng ứng dụng hay thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, Git index và các tệp đang được gắn trực tiếp khớp với `--to`, xác thực bốn điểm gắn chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã được xác nhận trước đó chỉ đang chờ bộ giám sát đối soát) cùng với một `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại kiểm tra cấu hình OpenResty, ghi nhận biên nhận ý định riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`, chờ các worker thay thế khởi động dưới cùng tiến trình master, và chỉ gia hạn phê duyệt khởi động đã lưu khi `launch` là `renew`. Nếu tín hiệu xác nhận RPC bị mất trong quá trình xác nhận, CLI sẽ thoát với mã khác 0 kèm `outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

### Khởi động lại với hạ tầng được giữ nguyên {#restart-with-preserved-infrastructure}

Đối với một bản phát hành được giữ lại, hãy kiểm tra quá trình khởi chạy bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau thao tác dừng đã được rà soát, hãy dùng chuỗi digest trả về cho chính lần khởi chạy đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi chạy bảo toàn sẽ kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng chứng hạ tầng gốc. Nó bỏ qua việc cấp phát, thiết lập, migration, tải lên tệp tĩnh và cấp phát môi trường; bất kỳ sự sai lệch nào cũng sẽ từ chối việc khởi chạy. Thay đổi về môi trường chạy hoặc đường dẫn cài đặt có thể làm mất hiệu lực chuỗi digest trước đó, đòi hỏi phải rà soát lại từ đầu.

`stack stop --keep-infrastructure` lựa chọn bền vững chính sách bảo toàn. Một lệnh khởi chạy thông thường hoặc tự động khởi chạy không thể âm thầm thay thế chính sách này bằng đối soát. Tùy chọn tường minh `--infrastructure reconcile` là một thao tác cấp phát, thiết lập và migration được rà soát riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi chạy đầu tiên hoặc sau khi thay đổi một môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện trong mục **Stacks → Diagnose** trên Console. Đầu ra JSON bao gồm `checkedAt`, `durationMs`, `status`, trường `checks` có cấu trúc và phạm vi `deferred` tường minh. Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các bước tạo mới hoặc tải xuống dự kiến; `1` nghĩa là đã phát hiện yếu tố gây chặn; `2` nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Kiểm tra điều kiện tiên quyết thành công không đảm bảo cho quá trình migration cơ sở dữ liệu hay khởi động ứng dụng. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, tình trạng sức khỏe, mức độ sẵn có của image và named-volume, các điểm gắn kết (bind mount) và xung đột cổng máy chủ. Các kiểm tra trên máy chủ đích từ xa vẫn được đánh dấu rõ ràng là chưa đầy đủ; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình mà daemon đã nạp; hãy nạp lại cấu hình đó sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đã dừng sang nút đã được rà soát {#move-a-stopped-stack}

| Lệnh | Nội dung xác lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đạt chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và chuỗi digest đơn vị cho bản phát hành và bên tiếp nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên máy tiếp nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã rà soát bằng phiếu cấp quyền của bên tiếp nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã phát hành đối chiếu với ví bằng dấu vân tay có salt đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack>` | Rà soát bản phát hành và bên tiếp nhận của một stack đã dừng. Truyền chuỗi digest trả về vào `--review` để ghi nhận vị trí đặt này. |

Quyết định đặt vị trí xác định đích đến. Hãy xác minh tình trạng môi trường chạy và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra thông tin đăng ký theo dõi của ứng dụng, `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi về sau.

Các lệnh này nhận đối số `[app]`. Khi không chỉ định ứng dụng, chúng sẽ tác động lên **tất cả** các ứng dụng đang được quản lý.

Trong phiên bản 0.4.9, `start`, `stop` và `restart` sử dụng đầu ra dạng văn bản. Các lệnh này từ chối `--json` và `OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Hãy dùng `omnitron list --json` để quan sát có cấu trúc trạng thái ứng dụng kết quả.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi chạy một ứng dụng theo tên thông qua daemon đang chạy. Thao tác khởi chạy toàn hệ thống cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi chạy |
| `omnitron reload [app]` | Tải lại một ứng dụng được giám sát theo tên, lần lượt từng tiến trình con một. Các ứng dụng cổ điển sẽ khởi động lại. Lệnh hàng loạt hiện tại kích hoạt khởi động lại toàn bộ. |

Hãy dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng hiện có sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi nạp lại dự án. Tên ngắn dùng chung bởi hai stack đòi hỏi người vận hành phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, `start` và `restart` sẽ chấp nhận khai báo từ dự án và stack tương ứng. Nếu một lệnh khởi chạy theo tên không thể kết nối tới daemon, lệnh sẽ thoát với lỗi. Khởi động daemon bằng `omnitron up` cũng có thể khởi chạy các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động đến mọi ứng dụng được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. `start` và `stop` báo lỗi kết nối bằng mã thoát khác 0. Trong 0.4.9, `restart` có thể trả về mã thoát 0 sau khi báo daemon không khả dụng; hãy xác nhận trạng thái ứng dụng quan sát được thay vì chỉ dựa vào mã thoát đó. Nếu kết nối bị ngắt sau khi gửi yêu cầu, hãy kiểm tra bằng `omnitron list` trước khi thử lại. Dùng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên chỉ điều khiển nhóm tiến trình hiện tại; nó **không** lưu trữ việc loại trừ ứng dụng trong một stack đang bật. Một lần khởi chạy stack sau đó hoặc quá trình khôi phục khi khởi động hệ thống có thể khởi chạy lại ứng dụng đó. Không sử dụng biên nhận dừng thành công như một đảm bảo rằng cổng hay danh tính khối lượng công việc sẽ vẫn khả dụng cho tiến trình thay thế. `stack stop` ghi nhận ý định bền vững cho **toàn bộ stack**; nó không thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng stack vẫn hoạt động. [Hợp đồng chủ sở hữu theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp hàng rào ở tầng thấp hơn, nhưng vòng đời từng ứng dụng công khai hiện chưa cung cấp đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Một hàng cho mỗi ứng dụng, sau đó là một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn bộ daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In ra cấu hình ecosystem đã được phân giải |
| `omnitron init [--force]` | Ghi một cấu hình khởi tạo vào thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc truyền tường minh `--force`. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi cấu hình ứng dụng và stack trống để đăng ký. |

Việc hủy lời nhắc xác nhận ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế trong chế độ không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [dự án khởi tạo](./projects.md#choose-a-project) mới. Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là
một mục trong topology tiến trình của ứng dụng, và hai cột của nó
thể hiện điều mà một con số đơn lẻ không thể diễn đạt hết.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều
tiến trình và hàng đó in ra một trong các pid của chúng, vì vậy nó cũng in
số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng đó bị
lệch so với khai báo trong topology, nó được hiển thị dưới dạng `×1/2` màu
vàng; `doctor` cũng báo cáo sự sai lệch tương tự dưới dạng một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó.
Supervisor lưu bộ đếm số lần khởi động lại cho từng tiến trình con, và một pool không phải là
tiến trình con của supervisor, nên đối với hàng pool câu trả lời trung thực là nó không
được theo dõi. Hiển thị `0` sẽ khiến trạng thái "chưa từng khởi động lại" và "không được đếm"
trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó —
không phải của ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước thuộc một ứng dụng
đã chạy một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập giới hạn như mục **System** trên Console. Một node được chỉ định theo tên sẽ được truy vấn qua mesh đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ snapshot. Hãy kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết kết quả đo không khả dụng, bị cũ hoặc không đầy đủ, hoặc đồng hồ của host chạy nhanh quá mức. Đầu ra JSON vẫn chứa mọi số đo đã thu thập thành công.

Thao tác khởi động stack cũng xuất kết quả ra JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu thành phần hạ tầng hay node nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát là 1. Lỗi hết thời gian truyền tải khiến kết quả chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết thông tin về chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log. Bỏ qua `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tiếp các bản ghi mới |
| `-n, --lines <N>` | Hiển thị N bản ghi cuối cùng (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc một mức do ứng dụng tự định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy của thông điệp |
| `--file` | Đọc từ tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ dự phòng sang tệp cục bộ |

Sử dụng handle đầy đủ của ứng dụng cho mục đích chẩn đoán trên production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng
cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file`
loại trừ lẫn nhau. Bỏ qua `--node` để đọc trên máy cục bộ. Đầu ra JSON ghi lại
nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào đã xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển TUI trực tiếp — ứng dụng terminal hiển thị CPU /
RSS / số lần khởi động lại của từng tiến trình theo thời gian thực. Thoát bằng phím `q`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp từ các chỉ báo của `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh các bộ đếm CPU / bộ nhớ / độ trễ / RPC hiện tại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng đã khai báo và khả năng sẵn sàng HTTP/TCP.
Một tiến trình đang chạy hoặc HTTP 200 không thể ghi đè lên một kiểm tra ứng dụng bị thất bại. Khi không có
tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Sử dụng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc đó. Cả hai
chế độ cho người đọc và JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh;
đầu ra JSON giữ lại từng kiểm tra riêng lẻ cùng lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét Docker + SSH trên các host đã biết để tìm các tiến trình do Omnitron quản lý
nhưng chưa có trong registry. Hữu ích khi di trú một fleet
hiện có.

## Điều chỉnh quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một pool tiến trình đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình
là bắt buộc; các ứng dụng classic và tiến trình singleton không thể thay đổi kích thước.
Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận giá trị từ 1 đến
`maxInstances` đã cấu hình (kích thước đã khai báo khi không cấu hình mức tối đa).
Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng
mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu khi bỏ trống.

Thao tác này thay đổi số lượng thành viên tại thời điểm chạy cho đến khi khởi động lại. Nó không ghi đè
cấu hình ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo, và cơ chế tự động mở rộng vẫn
hoạt động. Kết quả trả về số lượng quan sát được của pool đã chọn. Đối với các agent,
`omnitron --json scale <app> <count> --process <name>` trả về yêu cầu,
quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc
không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu
mà không làm thay đổi ứng dụng. Việc chỉ cập nhật backend sẽ không bổ sung năng lực
này cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Quét một lượt qua toàn bộ cài đặt, báo cáo các sự cố kèm theo
bằng chứng nhận diện và lệnh để khắc phục chúng.

Lệnh này đọc trực tiếp cơ sở dữ liệu thay vì thông qua daemon,
bởi vì một daemon bị thiếu schema vẫn trả lời các lời gọi RPC
hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** `id` của mỗi phát hiện đều bắt đầu bằng khu vực
nó xuất phát, nên bảng này chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Liệu daemon có phản hồi không, nhanh đến mức nào, có mới khởi động lại gần đây không, và có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và các cổng chúng khai báo so với các cổng chúng thực sự phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, tình trạng sức khỏe, các cổng đã publish và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý và bảng bị phình to chứ không chỉ lớn đơn thuần |
| `build` | Mã nguồn mới hơn sản phẩm build, mã nguồn chưa từng được build và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Liệu console có đang được phục vụ không và proxy của nó có kết nối được tới daemon không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; sự lặp lại chiếm đa số dù không có thông điệp đơn lẻ nào nổi bật; các dòng log bị lưu hai lần; một tác vụ đang được thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ số đo CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, được đọc từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào trả lời mà không cần thông tin xác thực, và liệu daemon có thể truy cập từ bên ngoài host này không |
| `doctor` | Một kiểm tra tự gặp lỗi khi thực thi, để không một khoảng trống kiểm tra nào bị bỏ qua âm thầm |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra dành cho máy đọc (xem bên dưới) |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức độ nghiêm trọng `error`, nên nó
hoạt động tốt như một cổng kiểm soát trong CI.

**Ý nghĩa của "không phát hiện vấn đề nào".** Một kiểm tra không thể chạy sẽ được
báo cáo riêng biệt với một kiểm tra đã chạy và không tìm thấy gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể truy cập sẽ kéo theo năm kiểm tra không chạy được và một
daemon không phản hồi sẽ kéo theo bảy kiểm tra. Nếu không có phần đó, một
khoảng trống âm thầm và một kết quả sạch sẽ in ra giống hệt nhau, và chúng dẫn hướng
người vận hành theo hai chiều ngược nhau.

Trong `--json`, sự phân biệt tương tự là hai trường:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` có nghĩa là "không tìm thấy gì"; `complete` có nghĩa là "mọi thứ đều đã
được kiểm tra". Một cổng kiểm soát chỉ đọc `ok` sẽ không thể phân biệt một bản cài đặt
khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, v.v. Một mục `skipped` ghi tên
`id` mà kiểm tra đó lẽ ra sẽ dùng để báo cáo, hoặc `prefix.*` khi một kiểm tra
báo cáo nhiều mục.

`project.config-unloadable` rất đáng biết trước khi bạn cần đến
nó: daemon từ chối khởi động với một cấu hình không thể tải,
thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà một lệnh
`omnitron up` thất bại trong thư mục của dự án đó lẽ ra đã báo cho bạn. Kiểm tra này
đọc các tệp thay vì hỏi daemon, bởi vì một
daemon đang giữ cấu hình nó đã tải từ nhiều giờ trước không thể cho bạn biết
tệp đó có bị chỉnh sửa kể từ lúc đó hay không.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các dịch vụ đang công khai, phân tích
chi tiết bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Kết xuất đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/dịch vụ |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị trong một token + bao đóng của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các đối số được phân tích dưới dạng JSON khi chúng có dạng JSON, ngược lại sẽ là
chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi hợp nhất các giá trị ghi đè
theo dự án / stack / từng ứng dụng).

## Daemon từ xa {#remote-daemons}

Sử dụng cùng các [kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một máy từ xa (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các máy từ xa đã đăng ký |
| `omnitron remote status <alias>` | Kiểm tra các vai trò đang chạy, quan sát của owner và các tiến trình ứng dụng |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên tất cả các máy từ xa (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Các metrics tổng hợp trên toàn fleet |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [triển khai và chuyển tiếp](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [dàn dựng và phát hành gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ mới của lease, epoch và các thao tác có rào chắn theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong
cấu hình daemon.

## Secret (được mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng cách nhập ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Chỉ định rõ đầu vào qua stdin cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã được giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (ẩn giá trị) |
| `omnitron secret delete <key>` | Xóa một secret |

Daemon lưu trữ một phong bì đã mã hóa trong kho lưu trữ trạng thái SQLite của nó; tệp `~/.omnitron/secrets.enc` trước đây là nguồn di chuyển kế thừa. Một daemon đang chạy nắm quyền ghi vào vault. Một thao tác ghi RPC bị từ chối sẽ không bao giờ quay về việc tự thay đổi các tệp của nó.

Bỏ qua giá trị để nhập mà không hiển thị ký tự trên terminal, hoặc truyền vào từ một nguồn an toàn qua stdin. Đầu vào được giới hạn ở mức 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ được loại bỏ. Đầu vào rỗng và việc xung đột giữa nguồn đối số vị trí với `--stdin` sẽ bị từ chối. Các giá trị truyền theo vị trí vẫn tương thích nhưng sẽ phát ra cảnh báo vì lịch sử shell và tham số tiến trình có thể làm lộ chúng. Lệnh `secret get` chủ đích in ra giá trị; chỉ sử dụng khi bạn thực sự muốn có đầu ra đó.

Hãy giữ các tham chiếu trong cấu hình dự án, ví dụ `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn, bundle frontend hoặc tham số dòng lệnh. Việc mã hóa khi lưu trữ không làm giảm đi nhu cầu bảo vệ cụm mật khẩu của vault, các bản sao lưu trạng thái và tài khoản máy chủ.

Quá trình triển khai từ xa gửi cấu hình đã phân giải và môi trường migration qua kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào tham số dòng lệnh. Deployment lease hiện có vẫn cô lập và bảo vệ các thao tác đó. Cấu hình node được hiện thực hóa thành các tệp riêng tư (0600) để các ứng dụng có thể khởi động lại độc lập với controller; quản trị viên của máy chủ đó có thể đọc các tệp này. Đầu ra của migration sử dụng bộ ẩn dữ liệu chẩn đoán chung, nhưng bản thân các ứng dụng vẫn phải tránh tự in ra giá trị secret. Các migration thất bại hoặc bị gián đoạn không được tự động thử lại: hãy kiểm tra sổ cái của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai và khôi phục stack {#stack-deployment-and-rollback}

Triển khai một bản phát hành đã build bằng `omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành trước đó sử dụng cùng quy trình này với ID trước đó đã được xem xét. Quy trình tiếp nhận, các bước kiểm tra truyền tải áp dụng và kiểm tra mức độ sẵn sàng vẫn được áp dụng. Đối với stack cục bộ, hãy xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết cách chuẩn bị, chuyển đổi có kiểm soát và khôi phục.

`omnitron deploy app` và `omnitron rollback` là các lệnh từ chối được giữ lại: chúng thoát với mã khác 0 mà không làm thay đổi ứng dụng. Đường dẫn theo từng ứng dụng trước đây của chúng có thể khởi động lại mã hiện tại nhưng không thể cài đặt phiên bản được yêu cầu hoặc khôi phục một artifact cũ hơn. Các mutation RPC tương ứng cũng từ chối trước khi có bất kỳ thay đổi nào đối với cơ sở dữ liệu hoặc tiến trình. Việc chấp nhận nhãn chiến lược trong bản ghi lịch sử không ngụ ý bất kỳ hình thức triển khai rolling, blue-green hay canary nào.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không đóng gói chuyển giao hay khởi chạy nó. Để build một bản phát hành kèm theo source commit, manifest và các gate, hãy sử dụng `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho stack đang chạy. Lệnh cấp cao nhất; không có cờ.

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO / tùy chỉnh) được cấp phát theo `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi chạy tất cả các dịch vụ hạ tầng |
| `omnitron infra down` | Gỡ bỏ các container thuộc quyền sở hữu của cấu hình độc lập hiện tại và giữ nguyên các volume của chúng. Tùy chọn kế thừa `--volumes` sẽ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát từ xa theo từng node. [Đọc danh mục kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký cho một hoặc tất cả các dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu lệnh SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--dry-run]` | Trong một hệ sinh thái độc lập, phân giải các ứng dụng được chọn thành các script migration của gói và chạy từng gói một lần theo thứ tự phụ thuộc. Xem trước các gói bằng `--dry-run`. Một script thất bại sẽ dừng chuỗi thực thi và xác định ứng dụng gây lỗi. |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc gỡ bỏ container. Một node đã đăng ký cần được tiếp nhận thông qua giao thức vòng đời cụm. Các thao tác trực tiếp trên container sẽ xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi gỡ bỏ.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra hợp lệ ngoại tuyến định nghĩa JSON và đồ thị phụ thuộc của nó. |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế bản sửa đổi đã được xem xét của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc bản sửa đổi hiện tại và gửi đi để thực thi |
| `omnitron pipeline status <runId> [--json] [--output]` | Kiểm tra các bước, số lần thử, trạng thái và tùy chọn xem đầu ra được giữ lại |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu, không phải phần thay thế mã nguồn. Các lần chạy thất bại, bị hủy và bị gián đoạn sẽ tạo ra mã thoát khác 0 cho lệnh status. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc mọi cơ sở dữ liệu stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Thu thập nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Thu thập danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu stack, các MinIO bucket đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu hoặc một lượt chạy `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch sao lưu |

Để loại trừ một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch đó. `omnitron backup schedules` xác định
các cơ sở dữ liệu chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã nạp và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn thu thập cơ sở dữ liệu được chọn.

Sử dụng project và stack tường minh cho sao lưu tài nguyên. Hạ tầng được giữ lại
khi các tác nhân ghi của ứng dụng bị dừng vẫn có thể được định địa chỉ. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại
project, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì
chọn stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu đúng
một đích cục bộ đủ điều kiện. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo mới và khôi phục yêu cầu quyền quản trị viên. CLI và các client Console dùng chung
contract Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt chạy `full` báo cáo độc lập từng đích, bao gồm cả các danh mục bucket chưa khai báo
và các lỗi. Nó bao phủ các tài nguyên đã cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ các daemon từ xa. Danh mục bucket MinIO lấy từ
`buckets` đã khai báo của stack. Việc thu thập artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện trong
tham số lệnh của máy chủ. Một snapshot chỉ được công bố sau khi truyền tải và xác thực
bản lưu trữ. Thay đổi danh mục trong quá trình sao chép, tên đối tượng không được hỗ trợ và các tên
xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn các byte hiện tại, không bao gồm lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hay thẻ. Một lượt chạy full không phải là snapshot nguyên tử xuyên suốt các dịch vụ.
Hãy tạm dừng các tác nhân ghi khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục ghi đè các
key đã lưu trữ, giữ nguyên các key khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích đến trước khi cho phép các tác nhân ghi hoạt động trở lại.

Các bản dump cơ sở dữ liệu sử dụng một tệp trung gian riêng tư và một hạn mức thời gian chung cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Hạn mức truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần dump hoặc khôi phục. Cấu hình giá trị này trên từng daemon, như mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Tệp đích
được tạo độc quyền; một tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa nó được đồng bộ xuống đĩa trước khi xác nhận công bố thành công. Nếu không thể xác nhận
việc công bố hoặc đánh chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi
sẽ nêu rõ tên tệp cùng tình trạng chưa xác định. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` cũ chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
lỗi xóa tệp sẽ giữ lại nguồn để thử lại sau. Điều này bảo vệ chỉ mục;
nó không xác minh rằng một bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng.

Yêu cầu thất bại, thu thập một phần và lượt thu thập rỗng sẽ trả về mã thoát CLI khác 0.
Các thay đổi về khôi phục và lịch sao lưu yêu cầu xác nhận tích cực.
Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu với một chỉ mục rỗng và vẫn
hiển thị các stack chưa được bao phủ khi không có bản sao lưu hay lịch nào tồn tại. Một lượt chạy theo lịch
thất bại trước đó vẫn giữ nguyên cảnh báo trong một truy vấn trạng thái vốn thành công.

`omnitron backup schedules` báo cáo hạn mức truyền tải cơ sở dữ liệu hiệu lực bên cạnh
các lịch và kết quả cuối cùng của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Hạn mức hết hạn là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng tại lỗi SQL đầu tiên.
Cả lỗi SQL lẫn hết thời gian chờ đều không hoàn tác (rollback) các câu lệnh đã áp dụng lên đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tác nhân ghi ở trạng thái dừng và
kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi theo cách khác.

Việc một Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container của nó đã
dừng lại. Pipeline báo cáo phần dọn dẹp chưa được giải quyết thay vì khẳng định đã chấm dứt.
Hạn mức cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền tải S3 và bản lưu trữ Tor có giới hạn riêng. Tính năng ghi đè theo từng cơ sở dữ liệu và
xác minh việc chấm dứt lệnh exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Khả dụng từ Omnitron 0.4.13.** Các lệnh này phơi bày contract thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt thử sao lưu và khôi phục chưa hoàn tất. Khi truyền UUID đầy đủ, lệnh sẽ
đọc lượt thử đó, bao gồm cả lịch sử trạng thái kết thúc của nó. Thao tác kiểm tra là chỉ đọc.
Việc hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản revision
đã được kiểm tra. Một revision cũ sẽ thất bại mà không tự lấy revision mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một quá trình thực thi đó; nó không bao giờ lặp lại một lần dump hay khôi phục.
`cancel` yêu cầu chủ sở hữu dừng lượt thử đó và chờ xác nhận trong thời gian giới hạn.
Một lượt đối soát thành công có thể trả về một bản sao lưu **thất bại**: điều đó có nghĩa là quá trình thực thi đã dừng
được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không xác định
sẽ trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm toàn bộ
biên nhận trong lỗi JSON. Một lượt thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không thăng cấp
một bản lưu trữ chưa hoàn chỉnh hay tự tạo ra một container ID khi việc tạo container chưa được xác nhận.

Trong một backend được dựng với `982499fb`, một lượt truyền tải cơ sở dữ liệu hết hạn mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là hạn mức thời gian
đã trôi qua và quá trình thực thi vẫn cần đối soát. UUID thao tác liên kết
biên nhận với chẩn đoán của daemon kèm pha truyền tải và số byte
của bản lưu trữ. Trên các bản dựng cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi daemon
khi một biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét một bản sao lưu không xác định {#backup-unknown-review}

**Khả dụng từ Omnitron 0.4.13.** Khi quá trình đối soát của executor không thể xác định được
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định rằng bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và revision đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn giữ là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp trung gian chưa giải quyết
vẫn giữ nguyên vẹn. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm giữ cơ sở dữ liệu, trong khi việc khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi quá trình đối soát gốc xác nhận lượt thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối xem xét khi nó vẫn đang sở hữu lượt thử hoặc đang chuẩn bị
chuyển giao runtime. `backup operations` tiếp tục hiển thị các lượt thử không xác định đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
revision mới hơn. Việc hủy và đối soát vẫn giữ các bước kiểm tra kết quả riêng của chúng.

Đối với một controller có trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Nó yêu cầu mọi dịch vụ được quản lý phải được dừng thông qua vòng đời thông thường,
chủ sở hữu đã ghi nhận phải tắt sạch sẽ kèm bằng chứng tiến trình gốc, và một runtime được chọn
hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
cửa sổ bảo trì và phương án hoàn tác trước khi đi theo luồng này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một controller có đủ khả năng.

Một khi việc xem xét đã được ghi nhận, việc lựa chọn runtime, thay thế backend và phục hồi
sẽ từ chối một controller không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Việc hoàn tác phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
chủ sở hữu thực thi quay về phiên bản trước đó của chúng. Đây là một quyết định chấp nhận (admission),
không phải là sửa chữa cho biên nhận thực thi bị thiếu.

Các lịch sao lưu được duy trì bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon đang tắt.
Hoạt động thu thập, khôi phục và lưu giữ theo lịch đang chạy sẽ chặn việc chuyển giao backend. Quá trình chuẩn bị
tạm dừng tiếp nhận lịch, và một lượt chuyển giao bị hủy bỏ sẽ kích hoạt lại các lịch đã lưu.

Omnitron 0.4.9 cũng rào chắn (fence) các thao tác `OmnitronBackups.deleteBackup`
tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Việc khôi phục và xóa cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ
độc lập vẫn độc lập với nhau. Một thao tác xóa chỉ được xác nhận sau khi các tệp và
mục chỉ mục của nó đã bị xóa. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn lưu giữ phần dọn dẹp chưa hoàn tất.
Thao tác liệt kê không bao giờ tự động hoàn tất ngầm việc xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi số lượng bản sao (scale) một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký máy vật lý / máy ảo để vận hành fleet và
triển khai từ xa. Khác với `remote daemons` — node là các đích SSH
có thể chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Các node đã đăng ký và khả năng kết nối được quan sát lần cuối. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (alias `rm`) | Gỡ bỏ một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH hiện có từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa fleet. Mỗi node bao gồm đầy đủ ID, các endpoint, runtime, thẻ (tag) và trạng thái gần nhất. Trạng thái `null` có nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller cũ hơn.

Đối với xác thực bằng khóa SSH, registry của node lưu một tham chiếu tệp hoặc một khóa riêng tư đã mã hóa. Khi đọc hoặc chỉnh sửa một node, **Keep stored key** sẽ hiển thị đối với khóa nhúng trực tiếp (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu chọn thông tin xác thực một cách tường minh. Các inline key hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực ban đầu được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` chỉ đọc trừ khi cung cấp `--restore`. Lệnh này so sánh các mẫu
nguồn được lưu giữ với PostgreSQL bằng dấu thời gian gốc, giá trị và các nhãn đã
chuẩn hóa. Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu được khôi phục thông
qua giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi
giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận `1..2000`; mỗi trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được giải quyết và một
đối tượng `continuation`. Tiếp tục với `after`, `through` và `epoch` của nó bằng
`--after`, `--through` và `--epoch`. Sau một xác nhận thất bại, hãy thử lại với cùng
con trỏ đó. Việc lặp lại một lần sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới nào.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục nào chưa xác minh
sẽ phản hồi như một thao tác không làm gì (no-op). Đối với một node cũ hơn bị thiếu
dữ liệu, hãy chuẩn bị một bản cập nhật tương thích hoặc một worker bảo trì đã được
duyệt; lệnh này không âm thầm thực thi mã qua SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Nhắc nhập ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, terminal tương tác sẽ hiển thị lời nhắc nhập ẩn: nhấn **Enter**
để gửi mật khẩu hoặc passphrase của khóa, và **Ctrl+C** để hủy mà không làm thay đổi node.
Pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng được loại bỏ, trong khi khoảng trắng
được giữ nguyên. Dữ liệu đầu vào giới hạn tối đa 64 KiB. Secret không bao giờ được truyền
dưới dạng đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trên `node update`, secret thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node đang dùng xác thực bằng
khóa sẽ nhận passphrase của khóa mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật autostart; `-f, --force` thay thế tường minh container thuộc quyền sở hữu của instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt autostart |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ được công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nếu cần mà không làm thay đổi autostart |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho cả CLI và daemon. Lệnh
start sử dụng socket quản trị cục bộ của daemon đang phục vụ cùng các cổng và chính
sách công bố đã cấu hình của nó. Lệnh status và stop kiểm tra Docker một cách độc lập,
vì vậy một backend bị lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật
runtime đã được duyệt đang hoạt động sẽ giữ chỗ cho các thay đổi Console cho đến khi
biên nhận của nó đạt trạng thái kết thúc. Các thao tác vòng đời cục bộ này sử dụng cơ
chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ tùy chọn toàn cục `--json`. Đầu ra của build bao gồm `distPath`
và `durationMs`; đầu ra của tiến trình con thực hiện build được ghi lại. Lệnh start báo
cáo `running`, `healthy`, `port`, `url` và `autoStart` quan sát được; lệnh stop báo cáo
`stopped` và `autoStart`. Giá trị `autoStart` là `null` nghĩa là không có cấu hình daemon
nào được lưu trước đó để cập nhật. Lệnh open chờ trình khởi chạy trình duyệt hệ thống và
báo cáo `browserOpened` cùng thông tin liệu nó có phải khởi động Console trước hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: không có daemon),
`"unknown"` (thao tác container thất bại và có thể đã gây ra thay đổi một phần) và
`"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo, chẳng hạn như mở
trình duyệt hệ thống, bị lỗi). Kết quả `applied` không phải là rollback. Hãy kiểm tra
`omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Trạng thái và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, v.v.) |
| `2`  | Không thể kết nối tới daemon |
| `3`  | Xác thực quyền thất bại |

Kết hợp với đầu ra `--json`, các mã này đủ để điều khiển bất kỳ pipeline CI hoặc
agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — chuyển qua pipe sang jq cho mọi bước kiểm tra có thể viết script.
- **`omnitron logs my-app -f --grep error`** — thu hẹp theo dõi vào một mẫu lỗi nóng.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong dấu ngoặc kép cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy giúp tránh vô tình khởi động trùng lặp.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp đầu ra có định dạng giao diện; nó không ổn định.

## Phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và runtime.
Xem [Phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực,
chuyển giao qua kho artifact và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng
kết nối node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất của
chúng. `--json` mang theo cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa
đầy đủ, bao gồm trường hợp danh tính bản phát hành hiện tại chưa được báo cáo; không được
coi đây là "chưa triển khai gì". `release list` và `show` mô tả các artifact của
controller và lịch sử kiểm toán, không phải khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra chỉ đọc
tường minh đối với các gói lưu trữ được giữ lại, bootstrap và bản build framework được
báo cáo của từng stack. Lệnh này không khởi động lại ứng dụng hay thay đổi bằng chứng
khởi chạy của chúng. Mã SHA-256 và số byte của gói lưu trữ giúp nhận diện mọi bản phát
hành khớp trong danh mục; các sửa đổi, kết quả khớp mơ hồ và backend node không khả dụng
vẫn được hiển thị rõ. JSON giữ các kết quả này trong `installed`, tách biệt với các biên
nhận khởi chạy đã xác minh và lịch sử kiểm toán. Bootstrap khớp chỉ là một kiểm tra một
phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp. Thao tác này khả dụng
cho người xem (viewer) và bị giới hạn theo node, gói lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ quản lý tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` kiểm tra tài khoản. `--remove` yêu cầu ID tài khoản. Dự án cung cấp mô hình vai trò và phần cài đặt công cụ của mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Mặc định đọc khóa bảo trì gateway. `on --minutes 15` đặt một khóa có thời hạn; `off` giải phóng khóa. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã đóng gói dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit, kiến trúc, phiên bản Node và digest trong danh mục. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định (qualification). `--stage` phân phối các bản build danh mục tương ứng. `--apply` gửi kế hoạch sau khi mọi node đạt chuẩn. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi lệnh có tính lũy đẳng (idempotent). |
| `omnitron fleet rollout apply <id>` | Bắt đầu bản cập nhật backend được quản lý đã được duyệt theo đúng thứ tự trong kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi. |
| `omnitron fleet rollout reconcile <id>` | Kiểm tra một kết quả chưa chắc chắn đối với bằng chứng hiện tại trên node. |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Nên bắt đầu với `--dry-run`; `--keep` điều khiển số phiên bản được giữ lại. Working tree đang có thay đổi chưa commit yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Sinh một secret trong vault mà không in giá trị ra ngoài. `--bytes` chấp nhận 16–1024, mặc định 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép một giá trị giữa các khóa vault mà không in ra ngoài. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Sinh một cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ máy chủ từ xa mà không thay đổi chúng. Các bộ chọn có thể lặp lại tùy chọn: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình chứa thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi trên control-plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Chuyển trang tiếp theo với `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ này. `--limit` chấp nhận 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
thống kê (census), `--leftovers rehearse` xem trước việc xóa trong các giao dịch
được rollback, và `--leftovers apply` yêu cầu xóa có commit. Hãy kiểm tra kết quả
thống kê và chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet hiển thị `backupOperations` của từng đích. CLI và Console
hiển thị ID, phiên bản (revision) và tài nguyên của chúng trước khi áp dụng kế hoạch.
Các bản lưu trữ đã hoàn tất vẫn khả dụng. Một lần thử đã kết thúc không cần hủy; các
lần thử đang hoạt động bị thay đổi hoặc mới phát sinh yêu cầu một lượt duyệt mới.
Rollback tự động không có quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và host ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục lại quá trình kích hoạt bundle từ biên nhận (receipt) của nó. Hãy sử dụng biên nhận được tạo bởi thao tác tương ứng; khôi phục không phải là một bản phát hành mới hay một lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc quyền sở hữu của máy chủ một cách độc lập với các stack ứng dụng. `status` đọc generation đã cấu hình và generation quan sát được; `recover` khôi phục một lần phát hành bị gián đoạn. Các thao tác điều khiển bằng manifest sử dụng generation kỳ vọng cho bước kiểm tra compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè lên trạng thái mới hơn của chủ sở hữu. Hãy xem `omnitron infra ingress --help` để biết các thao tác khả dụng và cung cấp manifest JSON thuộc về máy chủ và chủ sở hữu tương ứng.

Đối với một khung thời gian bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và các cổng đã đặt trước của chủ sở hữu, đồng thời sử dụng `[{ "path": "/", "deny": 503 }]` cho phần locations của mỗi route. Xác thực và áp dụng cấu hình này trước khi thay đổi các dịch vụ hoặc static mount của chủ sở hữu đó. HTTPS sẽ trả về `503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên route của họ. Hãy lưu lại generation trước đó và bản sửa đổi của chủ sở hữu trong trạng thái bảo trì để dùng cho `infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra readiness nội bộ đã vượt qua. Việc khôi phục ingress chỉ thay đổi định tuyến, không làm thay đổi các tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì được duy trì qua các lần khởi động lại daemon cho đến khi có một thao tác phát hành hoặc khôi phục tường minh.

## Truy cập Console và SSH tương tác {#console-access-and-interactive-ssh}

`omnitron access` và `omnitron terminal` sử dụng cùng các dịch vụ và chính sách như Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Không gian làm việc SSH](./terminal.md) để biết về host pin được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản ghi danh đã được rà soát trên máy chủ khởi tạo ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản ghi danh công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh sách tài khoản an toàn, kèm con trỏ tiếp nối |
| `omnitron access create` | Tạo tài khoản với mật khẩu được đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò theo cơ chế compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay của máy chủ |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc quyền sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp có ghi nhật ký kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra đều sử dụng `--version` đã quan sát được. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp lưu trữ hoặc một thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và cách khôi phục.

JSON của lệnh dừng/trạng thái stack bao gồm một trường `stopOperation` bền vững với xác nhận theo từng node. Một phản hồi bị thất lạc được coi là chưa được xác nhận, và CLI sẽ thoát với mã lỗi cho đến khi mọi node bắt buộc xác nhận đã dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops) để biết về cơ chế thử lại, các ràng buộc cấp phát hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — chức năng của từng thành phần
- [Daemon](./daemon.md) — những gì `up` / `down` thực sự thực hiện
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi
  lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
