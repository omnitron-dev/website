---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra những gì bản rà soát cấp phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration
thực thi trong tiến trình CLI; các migration ứng dụng có thể chạy mà không cần
daemon đang chạy.

Dùng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám sát [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần xem |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã cập nhật chưa? | So sánh gói và Git commit ở từng hàng backend, owner và guardian. Quá trình chuyển giao backend có thể để các vai trò khác ở bản build cũ hơn. |
| Dữ liệu quan sát có mới không? | Kiểm tra **Owner RPC**, độ tuổi của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận sức khỏe và bản phát hành. Một tiến trình đang online vẫn có thể đang chờ một dependency. |

Các peer cũ hơn có thể lược bỏ phiên bản hoặc các tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng các thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này
chỉ định dạng các lệnh chỉ đọc. Các tên chỉ nằm trong trình duyệt của bạn.
Hãy tự chạy lệnh kết quả đối với controller mục tiêu.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu với một ảnh chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình. Đổi `reports` và `dev` thành project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một bản thay thế có thể đi vào hoạt động giữa hai lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng phát hành, khởi chạy và hạ tầng. Một sự thay đổi danh tính sẽ
bắt đầu một cặp quan sát mới. Nếu hết thời gian chờ, stack sẽ được giữ nguyên.

Nếu thiếu một điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi động. Đối với quá trình truyền tải từ xa, hãy so sánh thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                              |
| ----------------------------------------- | ----------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON dễ đọc bằng máy; tắt spinner và định dạng màu    |
| `--version`                               | In ra phiên bản CLI                                   |
| `--help`                                  | Trợ giúp cho từng lệnh                                |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi
tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Quy tắc này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và các alias.

Một lệnh JSON đã khai báo nhưng kết thúc mà không trả về kết quả sẽ báo lỗi
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra của chúng
và xả hết stdout lẫn stderr trước khi thoát, nhờ vậy các bản xuất log lớn vẫn nguyên vẹn
khi được pipe sang một tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Các lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Bản build controller** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Phê duyệt bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Project** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topology** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Vòng đời ứng dụng** | `start`, `stop`, `restart`, `reload` |
| **Thông tin** | `list` (alias `ls`), `status`, `config`, `init` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán** | `doctor`, `inspect`, `exec`, `env` |
| **Schema cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Triển khai** | `deploy app`, `deploy build`, `rollback` |
| **Hạ tầng** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Sao lưu** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` chủ động thu thập các khai báo
dependency khởi động vào SQLite riêng mà không khởi chạy ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi
vẫn giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho viewer.
Hãy làm mới sau khi build lại ứng dụng hoặc dependency; kiểm tra thời gian nguồn/thu thập và
các cảnh báo độ phủ bằng `project topology` hoặc `topology show`.

Dùng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` đọc vị trí đặt đã cấu hình, mong muốn và
quan sát được. `export` ghi ra JSON khả chuyển; `draft <project> <stack> <file>` lưu một
bản nháp được bảo vệ theo phiên bản; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận đích đến đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy một
migration. Xem [rà soát, phân quyền và giới hạn topology](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn một cấu hình; `--daemon` chỉ định rõ cơ sở dữ liệu của
daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` khôi phục lại một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Việc chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi schema của controller dạng cụm, hãy dùng quy trình schema backend đã được rà soát. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> --check` xác thực bản ứng viên và artifact dùng để rollback. Khi không có `--check`, lệnh này chỉ thay thế backend đang ở chế độ thường trú. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi cho backend cũ nghỉ hưu; `backend recover <checkpoint>` từ chối chiếm quyền của một backend đang hoạt động không liên quan; lệnh này có thể đối soát (reconcile) một bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong khi public backend API chưa khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend. Đối với bản cài đặt người dùng được quản lý trên macOS có nguồn đã chuẩn bị được khôi phục đã công bố chứng chỉ sẵn sàng rồi thoát ở trạng thái giữ `unconfirmed`, hãy chạy `omnitron --json backend recover --certified-source --check` để kiểm tra bản ghi đã chứng nhận và `omnitron --json backend recover --certified-source --review <sha256>` để ủy quyền tiếp tục cùng bản phát hành mà không kết hợp với đối số checkpoint hay các cờ khôi phục khác. Việc truyền `--review` kèm theo một checkpoint theo vị trí sẽ bị từ chối để một thao tác kiểm tra không vô tình thực thi việc khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ cố định mà không kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của bản cài đặt. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này ghi nhận (commit) lựa chọn sau khi đã sẵn sàng và giữ lại bản rollback. Trình khởi chạy ổn định nằm tại `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ bootstrap quản lý riêng cho việc khôi phục. Nếu một bản cập nhật trước đó khiến trình khởi chạy còn ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Lệnh này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử (atomically) dưới khóa cài đặt. Lệnh không chọn backend khác hay khởi động lại các dịch vụ hoặc ứng dụng, và từ chối nếu có quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ quá trình xét duyệt (admission) artifact backend; việc khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối với instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả xác định các bản phát hành hiện tại, bản đề xuất và phạm vi migration. Bạn có thể chạy bước kiểm tra này khi các ứng dụng đang trực tuyến. Thao tác chọn (selection) sẽ lặp lại các bước kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm đã tắt sẽ so sánh toàn bộ sổ đăng ký SQLite migration của nó ở cả hai bản phát hành. Các controller, worker đã ghi danh và các bản cài đặt chưa có vai trò được quản lý được chứng minh sẽ so sánh cả hai sổ đăng ký. Các worker migration bị thay đổi đòi hỏi một bước chuyển đổi dữ liệu riêng biệt. Một lần kiểm tra chọn nguội (cold-selection) thành công không chứng minh tính tương thích với owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc rà soát backend nóng (warm backend review) yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã rà soát, digest cấu hình và các lượt sao lưu chính xác. Việc áp dụng chỉ có thể hủy các lượt thuộc quyền sở hữu đó thông qua các bản sửa đổi journal của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi cho bản cũ nghỉ hưu; việc rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển đổi. Một lệnh nâng cấp độc lập thực hiện một lượt xét duyệt mới ngay trong lệnh đó; một lệnh `--check` riêng lẻ chỉ là kiểm tra, không phải phê duyệt dài hạn. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã rà soát xuyên suốt các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục bên dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu chính (master database) và lưu một kế hoạch cho các bổ sung tương thích đã được rà soát rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng đó vào một bản ứng viên đã chỉnh sửa, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó để nâng cấp hoặc rollback giữa hai bản phát hành niêm phong (sealed releases) của nó. Các cầu nối cũ (legacy bridges), định nghĩa bị thay đổi, cơ sở dữ liệu lạ và các chuyển đổi schema của node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` cho phép chọn nguội sau một lần mở rộng cơ sở dữ liệu chính đã được áp dụng từ trước. Lệnh này kiểm tra biên nhận đã công bố riêng tư, các bản phát hành niêm phong gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau đó phải có cây migration của master và node giống hệt với đích của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt mở rộng mới. Việc chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện bước rà soát hạ tầng thông thường và có thể từ chối khi một thao tác khác vẫn chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời được khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi một bước chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau sự cố của execution owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch (unclean exit) có thể để lại các tiến trình ứng dụng còn sống. Một owner mới không thể tiếp nhận (adopt) các handle tiến trình gốc của chúng, và quá trình khởi động thông thường sẽ từ chối một biên nhận thoát không sạch trong cùng lần khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải cũng như rollback dành riêng cho node trước khi dừng các ứng dụng còn sống sót.

Trên macOS dùng launchd, hoặc Linux dùng các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sẽ niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu đã được ghi nhận trước khi gặp sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch này ràng buộc vòng đời tiến trình, lần khởi động của máy chủ, các dịch vụ đã cấu hình, controller journal và biên nhận owner thoát không sạch. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại launchd domain, phiên khởi động gốc, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ và không gửi tín hiệu tới ứng dụng. Các kế hoạch đã thay đổi hoặc kế hoạch cũ chưa được niêm phong đều đòi hỏi chuẩn bị lại từ đầu.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình phải đã dừng, các nhóm sở hữu quan sát được phải trống, mọi vòng đời đã ghi nhận phải không còn và các execution socket không còn tồn tại trong kernel. Các quan sát không xác định hoặc chưa đầy đủ, cấu hình, journal, phiên khởi động hoặc kế hoạch bị thay đổi sẽ khiến việc khôi phục bị từ chối. Chỉ có owner socket cũ đã được chứng minh là hết hiệu lực mới được phép xóa. Biên nhận thoát không sạch ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để giả mạo là đã tắt sạch.

Trên macOS, bằng chứng này bao phủ các danh tính đã cung cấp, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách ra và đổi tiến trình cha (reparented) mà chưa từng được ghi nhận trong nhóm đó thì không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm cả các tiến trình con cháu được ghi nhận độc lập và kiểm tra kỹ quá trình rút tải; đừng coi kết quả tìm kiếm tên tiến trình trống là bằng chứng. Mọi quan sát gốc từ `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, dùng chung với bước kiểm tra vòng đời tiến trình. Chuỗi `kern.boottime` trước đây có thể bị trôi trong khi cùng một nhân kernel vẫn đang chạy; dấu thời gian thay đổi không bao giờ chứng minh rằng máy đã khởi động lại. Một biên nhận cũ không sạch cần được đối soát tường minh ngay cả khi văn bản của nó khác đi. Một kế hoạch mới sẽ ràng buộc UUID hiện tại trong khi vẫn giữ nguyên toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên chuỗi thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện cho quá trình khởi động bình thường. Các danh tính log-writer cũ hoặc sai định dạng sẽ giữ trạng thái chưa xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và việc khôi phục chỉ tiếp tục sau khi đã xác lập được tiến trình gốc thực sự đã chết.

Một owner thay thế tương thích sẽ tiêu thụ bản xác nhận đúng một lần dưới một khóa kernel trước khi khởi động các ứng dụng. Linux dùng `flock`; macOS dùng `lockf` gốc của hệ điều hành. Node giữ lại file descriptor đang khóa sau khi helper thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi quá trình công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi các xung đột vô tình (accidental races) và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng filesystem UID.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất việc tắt thực sự sạch. Không được hứa hẹn việc rollback không điều kiện về binary cũ sau một sự cố owner khác. Cơ chế tự động tiếp nhận các tiến trình mồ côi hiện chưa được triển khai.

Xem [yêu cầu, lần chuyển đổi đầu tiên và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` phụ trách xác minh artifact native. `omnitron runtime update`
phụ trách quá trình chuyển đổi đã qua rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã được ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và tính tương thích của host mà không thực thi bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ngoại tuyến. Truyền thêm digest cũng sẽ kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận bản ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng quyền tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau một lần chuyển đổi tiến trình |

Để theo dõi tiến trình trong lúc cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon đang dừng hoặc bản ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn.
Để lấy đường dẫn thực thi đã xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước
khi áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau một phản hồi bị gián đoạn; không lặp
lại thao tác không chắc chắn. Nếu bản ứng viên đã phục vụ trạng thái được rà soát,
hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục cache phải là riêng tư đối với người dùng hiện tại. Xec tái sử dụng một
runtime đã xác minh cho cùng commit và trình tạo Node native; một bản checkout có
thay đổi đòi hỏi chuẩn bị lại. Trong bản checkout phát triển, công cụ cũng tự phát
hiện bản dựng phát hành cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và
phiên bản Node đó. Các byte được xác minh cục bộ trước khi sử dụng, không cần dựng
lại, sao chép tệp lưu trữ hay yêu cầu CI khác. Một artifact được chọn không hợp lệ
sẽ thất bại khi xác minh thay vì âm thầm lùi về bản dựng khác. Bước chuẩn bị không
kích hoạt runtime.

**Từ Omnitron 0.4.13:** bước chuẩn bị trên host giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của đích đã xác minh. Việc tái sử dụng kiểm tra định danh,
quyền hạn, quyền sở hữu và thời gian thay đổi của mọi mục mà không đọc lại cùng
nội dung đó. Một tệp, liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng
chứng; việc khôi phục lại các byte cũ không thể làm nó sống lại. Một tiến trình
mới hoặc bản sao tách biệt sẽ xác minh độc lập. Một đường dẫn và SHA-256 đã tuần
tự hóa không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép tối đa bốn gói độc lập cùng lúc. Quá trình cài đặt đẩy
xuống đĩa (flush) tối đa 16 tệp thông thường cùng lúc, sau đó mới đến các thư mục
sau các mục con của chúng. Mỗi giai đoạn chờ toàn bộ I/O đã tiếp nhận hoàn tất
trước khi trả về lỗi, và bước cài đặt chỉ công bố sau khi xác minh và tính bền
vững thành công. Các giới hạn này giảm công việc tuần tự mà không làm thay đổi
quyền tiếp nhận sao lưu, trạng thái đang chạy hoặc khôi phục lùi phiên bản.

Trong các bản dựng kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync` trả về
kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục dựng
tạm thời. Hãy giữ nguyên `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng
ký, lần thử xóa gần nhất và bất kỳ lỗi nào. Sau khi bị gián đoạn, chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Worker sẽ kiểm tra định danh của
thư mục và khóa dựng (build lock) trước khi xóa. Runtime đã cài đặt và biên nhận
cập nhật vẫn khả dụng trong suốt quá trình dọn dẹp.

Bước chuẩn bị ở chế độ chỉ đọc đối với công việc đang chạy. Kế hoạch của nó nêu
đích danh các lượt sao lưu thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể
hủy. Các thao tác khôi phục, kết quả không xác định và các thao tác chưa xác nhận
được quyền sở hữu cục bộ vẫn sẽ chặn quyền tiếp nhận; chúng không bao giờ được
coi là đã hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là mức sàn chấp nhận cho đến
bước xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ
chối trước khi tiếp nhận hoặc thay đổi tiến trình; kế hoạch đã rà soát không bị
thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện sức khỏe sẽ giữ nguyên
digest. Các thay đổi khác, bao gồm thế hệ ứng dụng, cấu hình, vai trò và hạ tầng,
vẫn yêu cầu các bước kiểm tra hiện có. Điều này không làm cho việc xoay vòng worker
trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp khởi động lại riêng tư (private restart snapshot) vẫn giữ nguyên digest
toàn vẹn đầy đủ của nó. Việc so sánh ý định khởi động lại chỉ loại trừ dấu thời
gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa giống hệt nhau không
làm mất hiệu lực kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường, các lựa chọn
bản phát hành và định danh owner/inventory vẫn bị ràng buộc.

Quá trình chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe,
trình theo dõi mã nguồn, các định nghĩa khởi chạy được giữ lại, Console và các
container native trong một thời hạn 15 phút duy nhất. Một quan sát về khởi động
hoặc sẵn sàng đang ở trạng thái chờ rõ ràng có thể hoàn tất trong ngân sách thời
gian đó. Ý định bị thay đổi hoặc quyền sở hữu từ bên ngoài sẽ bị từ chối ngay lập
tức. Lỗi mất lượt đọc hoặc quan sát hết hạn sẽ ghi nhận `recovery-required` mà
không tự động loại bỏ một bản ứng viên có thể đang khỏe mạnh. Hãy kiểm tra biên
nhận và đối soát trạng thái phục vụ hoàn chỉnh, hoặc yêu cầu khôi phục; cả hai
thao tác đều không lặp lại một lần khởi động không chắc chắn.

Một CLI được dựng với `af43c7e3` sẽ báo cáo ngân sách thời gian đã hết hạn trong
`details.timeoutMs`. Khi một phân hệ cung cấp một quan sát đang chờ,
`details.lastObservation` xác định giai đoạn, lý do và bất kỳ PID nào được báo
cáo của nó. Lý do tương tự xuất hiện trong `receipt.error` khi bạn kiểm tra bản
cập nhật ngoại tuyến. Một quan sát `console` có thể xác định một lần công bố
Console đang chờ. Một quan sát `applications` có thể nêu tên ứng dụng đang chờ
một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận `draining`. Trong các bản
dựng có chứa `d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát
container nginx mới trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ.
ID native, cổng, cấu hình và bản dựng được gắn (mount) của nó phải khớp với kế
hoạch. Biên nhận ghi lại thời điểm bắt đầu và kết thúc cấp phát trong
`consoleAllocation.target`. Một khi Console cũ giải phóng địa chỉ của mình, bộ
điều khiển sẽ khởi động chính container đó và đọc dấu bản dựng (build stamp) của nó
qua HTTP. Phản hồi Docker bị mất sẽ được đối soát dựa trên ID đã ghi nhận.

Trên một thực thể macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn giữ tên và cổng Console. Trong trường
hợp đó, bản cập nhật báo lỗi `The canonical Console belongs to another
allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự cũng có thể chặn quá
trình khôi phục trên bản dựng này. Hãy kiểm tra ID gốc trong
`plan.consolePublication.containerId`, biên nhận cấp phát và bản dựng đang phục vụ
qua HTTP trước khi lên lịch khôi phục có người vận hành hỗ trợ. Giữ nguyên
container hiện có và cấu hình của nó cho đến khi xác lập được định danh đang phục vụ.

Bộ điều phối được dựng với `d1068168` xác minh container nào đang giữ tên công khai
sau khi tắt có giám sát. Nó giải phóng bản tiền nhiệm đã rà soát theo Docker ID
đầy đủ của bản đó trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi đó.
Một container khác ở tên công khai sẽ chặn thao tác. Việc kiểm tra lại một cấp phát
đã sẵn sàng sẽ giữ nguyên thời điểm lần đầu tiên nó trở nên sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy các lượt
thử chưa hoàn tất được liệt kê trong kế hoạch. Một lượt thử đã hoàn tất sẽ được
quan sát mà không phát lại. Sau đó, bộ điều khiển yêu cầu một chứng chỉ khôi phục
mới và ý định khởi động lại không thay đổi trước khi dừng bất kỳ tiến trình nào.
Một lượt thử sao lưu mới hoặc phiên bản đang hoạt động bị thay đổi đòi hỏi phải
rà soát lại. Bộ điều khiển đang phục vụ quảng bá
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng được bảo toàn qua quá trình thay thế backend: bộ điều khiển mới
đọc cùng một biên nhận cập nhật native đó trước khi khôi phục các lịch trình và
tiếp nhận các hiệu ứng sao lưu. Các lịch trình đã lưu tiếp tục chạy sau khi
`accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả khi phản hồi
CLI bị mất. Trong khi bị giữ, một bộ quan sát đơn lẻ theo phạm vi sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hay
ghi đè lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng
thái tạm dừng; trường JSON `admission` của nó bao gồm digest/giai đoạn cập nhật
hoặc lý do `unconfirmed` nếu bằng chứng bị thiếu hoặc không hợp lệ.

Nếu tiếp nhận thất bại trước khi tắt, bản cập nhật tự giải phóng trạng thái tạm
dừng của chính nó và ghi nhận `aborted`; các ứng dụng tiếp tục chạy mà không cần
khởi động lại để khôi phục lùi. Xác nhận giải phóng bị mất sẽ để lại `draining`
trong biên nhận. Việc khôi phục giai đoạn đó chỉ giải phóng quyền tiếp nhận của
cùng kế hoạch đó, không dừng hay khôi phục ứng dụng. `omnitron backend status` tiếp
tục báo cáo mọi hoạt động và tác nhân cản trở khôi phục.

Backend khôi phục lùi cũng phải hỗ trợ khởi động stack đã qua rà soát, trừ khi mọi
stack đã có sẵn bản rà soát bảo toàn hạ tầng được lưu chính xác. Việc cài đặt một
bản ứng viên mới không bổ sung khả năng này cho runtime trước đó. Đối với một bản
cài đặt cũ hơn, trước tiên hãy kiểm tra một lần chuyển đổi chỉ dành cho backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi lần chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend giữ nguyên owner và các ứng dụng; kế hoạch cục bộ tiếp
theo bao phủ việc khởi động lại chúng và giữ lại backend đã nâng cấp để phục vụ
khôi phục lùi cho owner. Xem [chuyển giao backend](./backend-handoff.md) để biết
phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo chương trình nhập `verifyRuntimeArtifact`,
`inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`,
`runtimeArtifactDigest` hoặc `runtimeDigestRecord` từ
`@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` trả về một
hàm kiểm tra `assertUnchanged()` cho một ảnh chụp hệ thống tệp đã xác minh
(`RuntimeArtifact`). Một ảnh chụp bị thay đổi sẽ làm mất hiệu lực bằng chứng; đây
không phải là quyền hạn bền vững để thực thi hoặc kích hoạt.

## Truy vết quá trình triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack mục tiêu. Đối chiếu ID bản phát hành và bên nhận với thao tác bạn đang theo dõi. Quá trình truyền tải hoàn tất chỉ xác nhận việc giao nhận. Hãy kiểm tra quá trình khởi chạy và tình trạng hoạt động của từng thế hệ trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit dự án và framework được ghim. Hãy xem xét tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Giữ bí mật đầu ra này. Sử dụng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập di trú | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lần chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy registry ứng dụng đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau ghi dữ liệu | `omnitron stack plan-recovery <project> <stack> <release>` tạo một định nghĩa gắn với bản phát hành quay lui, commit thăm dò và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào được ghim. |
| Kiểm tra điều kiện tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo xem mục tiêu có chấp nhận bản phát hành này hay không. Xem xét các yếu tố cản trở trước khi dừng bất kỳ thành phần nào. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên, hãy kiểm tra lần chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết liệu bên nhận đã thực hiện hành động hay chưa.

- Đối với một bản phát hành đã chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Thao tác này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao nào khác.
- Đối với thao tác dừng hoàn toàn, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Khớp `--operation`, `--source-node` và `--source-host` với lệnh dừng đã được rà soát.
- Đối với bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với giai đoạn thụ động bị gián đoạn, hãy sử dụng `omnitron fleet rollout inspect-stage-fence <node>` với một trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Lưu giữ kết quả quan sát và xác minh bằng chứng về host cũng như việc khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng là `omnitron service recover-stage-fence`.

`omnitron service recover-installation` xem xét trình cài đặt đã ngừng hoạt động và hợp đồng thuê (lease) của nó. Chỉ thu hồi hợp đồng thuê đã được rà soát trên phiên bản đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của bước này cùng với lần chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                              |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`         |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD) |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc trình giám sát      |
| `--no-infra`                 | Bỏ qua việc cấp phát hạ tầng Docker                   |
| `--no-watch`                 | Tắt tính năng theo dõi tệp trên toàn daemon           |
| `--master`                   | Lần chạy đầu tiên: cấu hình làm master trong cụm      |
| `--slave [host:port]`        | Lần chạy đầu tiên: cấu hình làm slave; địa chỉ master là tùy chọn |
| `--webapp` / `--no-webapp`   | Bật/tắt việc tự động khởi chạy giao diện Console      |

Khởi động ở chế độ foreground sẽ trao quyền điều khiển cho vòng đời daemon, không phải cho trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan xử lý việc tắt tiến trình này. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và trả về mà không khởi động controller thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách tuần tự mọi dự án, stack và
container hạ tầng được quản lý thuộc bản cài đặt độc lập này. Hỗ trợ cờ
`--json` toàn cục và trả về mã thoát khác 0 nếu việc tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang hoạt động và đang xếp hàng,
cũng như khả năng hỗ trợ xuất bản lên kho lưu trữ dùng chung. Hỗ trợ `--json` cho CI hoặc
các cổng kiểm tra của pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của controller, có thể giới hạn tùy chọn trong một `[project]` đã đăng ký.
Hỗ trợ `--json` cho các client agent hoặc CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một tác vụ build duy nhất theo ID, bao gồm các cổng kiểm tra (gates), tiến độ và lỗi gần nhất.
Truyền `--follow` để theo dõi quá trình chuyển đổi giai đoạn cho đến khi tác vụ hoàn tất; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang xếp hàng hoặc đang thực thi theo ID mà không ảnh hưởng đến các slot đang được
các dự án khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định tiếp nhận triển khai cho một stack cục bộ hoặc từ xa bằng
phương thức chỉ đọc giống như hộp thoại triển khai trên Console. Hỗ trợ `--json` và
trả về mã thoát khác 0 khi bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: xem xét việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--prepared <digest>` | Kiểm tra lại chính xác một nguồn thay thế đã được chuẩn bị |
| `--recovery-release <id>` | Xem xét một bản phát hành quay lui đủ điều kiện ghi dữ liệu trên schema đã di trú |
| `--recovery-run <uuid>` | ID lần chạy đánh giá gốc cho bản phát hành khôi phục |
| `--recovery-probe <commit>` | Commit Git đầy đủ của bản thăm dò khôi phục ứng dụng đã đủ điều kiện |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện tiếp nhận ghi lần đầu cho quá trình di trú bổ sung |
| `--verify-run <uuid>` | Đọc lại bản sao vật lý đã đóng gốc trong quá trình kiểm tra ghi lần đầu |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
khác 0 nghĩa là daemon đã dừng hoặc không thể kết nối. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng (force-kill) tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không
thực hiện rút tải ứng dụng tuần tự; hãy kiểm tra các tiến trình đang chạy và biên nhận của owner
sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident,
owner giữ cho các ứng dụng chạy trong khi guardian độc lập giám sát
backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, vì vậy việc
daemon gặp sự cố có thể làm gián đoạn chúng. Giám sát của hệ điều hành và giám sát ứng dụng có
trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron service install` | Đăng ký giám sát hệ điều hành; chế độ resident yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend đã chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng xuất bản bản ghi giám sát đã kiểm tra và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên host xem xét, cài đặt hoặc khởi động cặp systemd chuyên dụng. Thao tác cài đặt và khởi động yêu cầu bản rà soát chính xác. |
| `omnitron service uninstall` | Dừng daemon được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và báo cáo trạng thái của nó |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đã niêm phong được chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh bằng mã SHA-256 đầy đủ của nó. Tệp thực thi gốc
và các năng lực đã khai báo của nó phải đáp ứng backend được chọn. Cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau quá trình
tắt đã được rà soát. Lặp lại `service install --prepare` trong lúc đã dừng để rà soát các
vai trò đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc về cùng phiên bản, thư mục
thực thi, phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn
chính xác, bao gồm cả các bí mật không có mặt trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ từ chối quá trình chuẩn bị. Việc cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa
thao tác runtime và yêu cầu các tiến trình đã dừng cũng như các dịch vụ gốc ở trạng thái tĩnh; chỉ riêng việc
thiếu PID là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hay
nâng cấp năng lực của owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Thành phần được ghi |
| -------- | ------------------- |
| macOS | LaunchAgent tại `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | systemd user unit tại `~/.config/systemd/user/omnitron-daemon.service` |

**Việc khởi động lại chỉ áp dụng khi gặp sự cố**, do đó `up` và `down` vẫn giữ nguyên
ý nghĩa ban đầu. Lệnh `omnitron down` tuần tự thoát với mã 0 và giữ nguyên trạng thái dừng; sự cố
sập (crash) hoặc `SIGKILL` thoát bất thường và sẽ được khởi động lại tự động
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không làm mất đi tác dụng của lệnh `down` đối với
bạn.

Ở chế độ coupled, trình giám sát chạy cùng tệp `daemon-entry.js` mà `omnitron up`
fork ra — một luồng mã daemon duy nhất với hai trình khởi chạy — và điểm vào đó
nắm giữ cơ chế bảo vệ PID đơn phiên bản (single-instance pid guard), nên cả hai không bao giờ có thể cùng
liên kết (bind) đồng thời.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng từ mã nguồn sẽ làm mới các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ được phân giải lại ngay cả khi các tệp mã nguồn ứng dụng không thay đổi. CLI và RPC chỉ báo cáo thành công đối với các ứng dụng đã được xác nhận đang trực tuyến; hãy kiểm tra các lần khởi chạy thất bại hoặc đang tiến hành trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook và lockfile phân phối cho workspace sử dụng SDK |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Build SDK, khởi động một working tree cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần duy nhất. |
| `omnitron sdk status [--stack <name>]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh đầu ra SDK và các generation hiện tại của owner với các biên nhận làm mới đã ghi nhận. Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần một snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại snapshot đó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và lưu giữ lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry` | Khôi phục bản cài đặt từ registry đã đóng băng |
| `omnitron sdk vendored` | Khôi phục các gói lưu trữ SDK đã commit và xác minh tính toàn vẹn của lockfile, các tệp đã cài đặt và các gói phụ thuộc bắc cầu |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK và liên kết phụ thuộc được giữ lại mà không cần build lại hoặc cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển chỉ có hiệu lực trên máy cục bộ. Tiến trình theo dõi (watcher) chạy ở chế độ foreground của `sdk dev`; việc lưu lựa chọn không tạo ra một tiến trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc khởi động lại nó sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi được giữ lại với quyền sở hữu tệp đã được xác minh và các ứng dụng mã nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Lệnh sẽ từ chối ghi đè lên các chỉnh sửa không liên quan hoặc các đầu ra mà quyền sở hữu chưa được ghi nhận trước khi quá trình build hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và liên kết; nó không khởi động lại ứng dụng hay chứng nhận mức độ sẵn sàng của chúng. Hãy kiểm tra `sdk status` và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào build Turbo hiện tại, producer Node gốc (native) và các digest đầu ra. Lệnh chỉ báo cáo bản build là mới nhất khi chúng khớp với checkpoint build đã lưu. Mã nguồn hoặc các phụ thuộc thay đổi, một bản build chưa hoàn chỉnh hoặc một checkpoint cũ hơn đều yêu cầu chạy `sdk dev` để build lại; việc kiểm tra không bao giờ cài đặt, build hoặc khởi động lại ứng dụng.

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và các tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định xem một thay đổi có yêu cầu build lại hay không. Hãy khai báo các đầu vào build trong Turbo, bao gồm cả các bộ sinh mã (generator) và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi rõ ràng. Các thao tác lưu nguyên tử (atomic save) được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa được thực hiện trong khi đang build sẽ được xử lý sau đó. Đầu ra được sinh ra và các phụ thuộc đã cài đặt sẽ không kích hoạt vòng lặp build lại. Việc hủy bỏ sẽ đóng các watcher và chờ bản build đang chạy hoàn tất.
Xem [phát triển SDK cục bộ và triển khai từ registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án (project)* là một kho lưu trữ (repository) với nhiều stack được đặt tên. Đăng ký kho lưu trữ một lần; các cấu hình ở thư mục con sẽ đóng góp các stack cho owner đó. Xem [dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một kho lưu trữ một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ nguyên một namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành một bản đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phụ thuộc đã cấu hình và cảnh báo phạm vi bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét mã khởi tạo ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên bên trong một dự án (các giá trị thường gặp: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và hạ tầng vào một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack>` | Trạng thái theo từng ứng dụng bên trong stack |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm operation ID và release ID (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi chạy |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local). Giữ nguyên trạng thái đang dừng hoặc đang chạy của ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên đối với thao tác [tải lại Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được bảo toàn. |
| `omnitron stack prepare-release <project> <stack> <release>` | Tải về bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận đích và chuẩn bị sẵn các tệp lưu trữ trên một stack cục bộ |
| `omnitron stack start <project> <stack> [--release <id>]` | Khởi chạy stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi chạy sau sẽ tái sử dụng nó. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi chạy một stack cục bộ đang dừng từ mã nguồn đã đăng ký và xóa lựa chọn bản phát hành của nó. Các stack chỉ chạy bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục bản phát hành đang giữ trên các node trong một lần dừng cluster đã được xác nhận. Kết quả một phần hoặc chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Kiểm tra từng đích với `--dry-run`. Mặc định sẽ dừng các ứng dụng và container, giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn bảo toàn container và quyền sở hữu. Dùng cùng chế độ và digest đó khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (các container, cổng) |

Thao tác dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động khôi phục ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại backend hoặc owner sẽ không tự khởi chạy lại nó; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, quy trình xét duyệt, hàng rào thực thi và biên nhận theo từng node. Một node từ xa cũ không thể xác nhận việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận cơ chế dự phòng mang tính hủy dữ liệu. Xem [dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi Docker cục bộ khởi động lại {#revalidate-local}

Nếu các container cũ đã khỏe mạnh trở lại nhưng generation quan sát được của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy. Thao tác này yêu cầu một stack cục bộ đã đăng ký có quyền sở hữu hạ tầng của riêng nó, một cấp phát được giữ lại và một phê duyệt khởi động bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, các container ID và những thay đổi trong bản xem trước. Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác động của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực hiện hành. |
| Chỉ khác ở quan sát native | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái tạo lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu được giữ nguyên. |

Nếu quá trình khởi động cần một lượt xét duyệt riêng, hãy kiểm tra bằng lệnh `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào `omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại các container một lần nữa. Một container thay thế hoặc sự thay đổi về owner, cấu hình hay ràng buộc ingress sẽ chặn việc xác nhận. Cả hai bước đều không khởi chạy ứng dụng, không cấp phát container, không chọn bản phát hành hay chạy migration.

### Tải lại module Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập với container gateway được bảo toàn, quản trị viên có thể xem xét và tải lại một tệp `lua/*.lua` hiện có duy nhất (quyền `0644`) đã thay đổi giữa hai commit Git 40 ký tự khác nhau mà không cần dừng ứng dụng hoặc thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, Git index và các tệp đang được mount trực tiếp đều khớp với `--to`, kiểm tra hợp lệ bốn mount chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó chỉ đang chờ đối soát từ hệ thống giám sát) cùng với `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại sẽ kiểm thử cấu hình OpenResty, ghi lại một biên nhận ý định riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`, chờ các worker thay thế dưới cùng tiến trình master, và chỉ gia hạn phê duyệt khởi động đã lưu khi `launch` là `renew`. Nếu xác nhận RPC bị mất trong lúc xác nhận, CLI sẽ thoát với mã khác 0 kèm `outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với một bản phát hành được giữ lại, hãy kiểm tra thao tác khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau khi thực hiện thao tác dừng đã được xét duyệt, hãy dùng digest trả về cho đúng lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn sẽ kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng chứng hạ tầng native. Nó bỏ qua việc cấp phát, thiết lập, migration, tải tệp tĩnh lên và cấp phát môi trường; bất kỳ sự không khớp nào cũng sẽ khiến quá trình khởi động bị từ chối. Sự thay đổi về runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực digest trước đó, đòi hỏi một lượt xét duyệt mới.

`stack stop --keep-infrastructure` lựa chọn chính sách bảo toàn một cách bền vững. Một lệnh khởi động thông thường hoặc tự động khởi động không thể âm thầm thay thế nó bằng cơ chế đối soát. Tùy chọn tường minh `--infrastructure reconcile` là một thao tác cấp phát, thiết lập và migration được xét duyệt riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện tại **Stacks → Diagnose** trong Console. Đầu ra JSON bao gồm `checkedAt`, `durationMs`, `status`, danh sách `checks` có cấu trúc và phạm vi `deferred` tường minh. Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các thao tác tạo mới/tải xuống dự kiến; `1` nghĩa là phát hiện tác nhân gây chặn; `2` nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Một lần kiểm tra điều kiện tiên quyết thành công không chứng nhận rằng database migration hoặc việc khởi động ứng dụng sẽ thành công. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, trạng thái sức khỏe, tính khả dụng của image và named volume, bind mount và xung đột cổng trên host. Các kiểm tra trên target-host từ xa vẫn được đánh dấu tường minh là chưa hoàn chỉnh; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình đang được nạp trong daemon; hãy tải lại cấu hình sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đã dừng sang node đã được xét duyệt {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đạt chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình host công khai và digest của các unit cho bản phát hành và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và ủy quyền một lượt cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình host đã được xét duyệt bằng ticket của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các subaddress Monero mainnet đã cấp phát với một ví bằng các dấu vân tay có salt đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack>` | Xét duyệt bản phát hành và máy nhận của một stack đã dừng. Việc truyền digest trả về vào `--review` sẽ ghi nhận vị trí đặt đó. |

Quyết định vị trí đặt xác định đích đến. Hãy xác minh sức khỏe runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc quan sát mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra đăng ký của nó, `omnitron watch suspend <app>` để tạm giữ nó trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi trong tương lai.

Các lệnh này nhận một đối số `[app]`. Khi không truyền app, chúng sẽ thao tác trên **tất cả** các ứng dụng được quản lý.

`start`, `stop` và `restart` sử dụng đầu ra văn bản trong phiên bản 0.4.9. Chúng từ chối `--json` và `OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Hãy dùng `omnitron list --json` để có quan sát có cấu trúc về trạng thái ứng dụng sau đó.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi chạy một ứng dụng được chỉ định tên thông qua daemon đang chạy. Lệnh khởi chạy toàn hệ thống cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi chạy |
| `omnitron reload [app]` | Tải lại một ứng dụng có giám sát được chỉ định tên, lần lượt từng tiến trình con. Các ứng dụng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại sẽ kích hoạt khởi động lại toàn bộ. |

Sử dụng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng hiện có sẽ dùng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Một tên ngắn dùng chung bởi hai stack yêu cầu người vận hành phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, `start` và `restart` sẽ chấp nhận khai báo từ dự án và stack khớp tương ứng. Nếu lệnh start theo tên không thể kết nối tới daemon, nó sẽ thoát kèm lỗi. Việc khởi động daemon bằng `omnitron up` cũng có thể khởi chạy các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động lên mọi ứng dụng được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. `start` và `stop` báo cáo lỗi kết nối bằng mã thoát khác 0. Trong phiên bản 0.4.9, `restart` có thể trả về mã thoát 0 sau khi báo cáo daemon không khả dụng; hãy xác nhận trạng thái ứng dụng quan sát được thay vì chỉ dựa vào mã thoát đó. Nếu kết nối bị ngắt sau khi gửi yêu cầu, hãy kiểm tra `omnitron list` trước khi thử lại. Dùng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững việc loại trừ một ứng dụng trong một stack đang bật. Một lần khởi chạy stack sau đó hoặc quá trình khôi phục khi khởi động hệ thống có thể khởi chạy lại ứng dụng đó. Không sử dụng biên nhận dừng thành công như một đảm bảo rằng một cổng hoặc định danh workload sẽ vẫn còn trống cho một tiến trình thay thế. `stack stop` ghi lại ý định bền vững cho **toàn bộ stack**; nó không phải là giải pháp thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng anh em của nó vẫn hoạt động. [Hợp đồng sở hữu theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp hàng rào ở tầng thấp hơn, nhưng vòng đời từng ứng dụng công khai hiện chưa cung cấp đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn bộ daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình hệ sinh thái đã phân giải |
| `omnitron init [--force]` | Ghi một dự án khởi tạo mẫu vào thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc dùng tùy chọn `--force` tường minh. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi một cấu hình ứng dụng và stack trống để đăng ký. |

Việc hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Để thay thế ở chế độ không tương tác, cần dùng `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [dự án khởi tạo mới](./projects.md#choose-a-project). Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký dự án](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là một mục trong topology tiến trình của ứng dụng, và hai trong số các cột của nó thể hiện thông tin mà một con số đơn lẻ không thể diễn đạt hết.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều tiến trình và hàng này in ra một trong các PID của chúng, nên nó cũng in ra số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng đó bị lệch so với mức topology khai báo, nó sẽ hiển thị là `×1/2` bằng màu vàng; `doctor` cũng báo cáo độ lệch tương tự như một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó. Supervisor lưu bộ đếm khởi động lại cho từng tiến trình con, và một pool không phải là một tiến trình con của supervisor, nên với một hàng pool, câu trả lời chính xác là nó không được theo dõi. Nếu hiển thị `0` thì "chưa từng khởi động lại" và "không được đếm" sẽ trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có PID được in trên hàng đó — không phải của ứng dụng. Một tiến trình con đã khởi động lại một giờ trước thuộc về một ứng dụng đã chạy một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập giới hạn như mục **System** trong Console. Một node được chỉ định tên sẽ được truy vấn qua mesh đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ snapshot. Hãy kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết số liệu không khả dụng, đã cũ hoặc chỉ thu thập được một phần, hoặc đồng hồ máy chủ chạy nhanh quá mức cho phép. Đầu ra JSON vẫn chứa mọi phép đo thành công.

Việc khởi động stack cũng xuất kết quả ra JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ liệt kê các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Hết thời gian chờ truyền tải sẽ khiến kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi gửi lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết thông tin về chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log theo thời gian thực. Bỏ qua `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tiếp các mục log mới |
| `-n, --lines <N>` | Hiển thị N mục gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc một mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy của thông điệp |
| `--file` | Đọc từ tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một remote node đã đăng ký; không bao giờ dự phòng bằng tệp cục bộ |

Sử dụng tên định danh đầy đủ của ứng dụng cho chẩn đoán trên môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file` loại trừ lẫn nhau. Bỏ qua `--node` để đọc trên máy cục bộ. Đầu ra JSON ghi lại nguồn và node; kết quả rỗng không khẳng định rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trực tiếp trạng thái từng tiến trình, CPU, bộ nhớ RSS và số lần khởi động lại. Nhấn `q` để thoát; không chấp nhận `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`. Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát với mã khác 0 khi trạng thái tổng thể bị suy giảm hoặc không khỏe mạnh.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp tức thời về CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra các lượt chờ tổng hợp và bộ đếm bảng bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng tự báo cáo, trạng thái sẵn sàng đã khai báo và tính khả dụng HTTP/TCP. Một tiến trình đang sống hoặc mã HTTP 200 không thể ghi đè một kiểm tra ứng dụng thất bại. Nếu không chỉ định tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc đó. Cả chế độ hiển thị cho người dùng và JSON đều thoát với trạng thái 1 khi có bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh; đầu ra JSON giữ nguyên từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua `OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một hệ thống máy chủ hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một process pool đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình là bắt buộc; các ứng dụng classic và tiến trình singleton không thể thay đổi kích thước. Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận giá trị từ 1 đến `maxInstances` đã cấu hình (hoặc kích thước đã khai báo nếu không cấu hình giá trị tối đa). Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và dùng mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bỏ qua.

Thao tác này thay đổi thành phần tại thời điểm chạy cho đến khi khởi động lại. Nó không ghi lại cấu hình ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo và cơ chế tự động mở rộng vẫn duy trì hoạt động. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent, `omnitron --json scale <app> <count> --process <name>` trả về yêu cầu, quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố khả năng `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu mà không làm thay đổi ứng dụng. Chỉ cập nhật backend sẽ không bổ sung khả năng này cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Quét một lượt toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng nhận diện và lệnh khắc phục tương ứng.

Lệnh này đọc trực tiếp từ cơ sở dữ liệu thay vì thông qua daemon, vì một daemon bị mất schema vẫn trả lời các RPC hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** Trường `id` của mỗi phát hiện đều bắt đầu bằng khu vực xuất phát của nó, vì vậy bảng này chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Trạng thái phản hồi, tốc độ phản hồi, việc có vừa khởi động lại gần đây hay không và có đang tổng hợp chỉ số hay không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và đối chiếu các cổng mà chúng khai báo với các cổng thực tế đang phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, sức khỏe của chúng, các cổng đã công bố và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý và bảng bị phình to bất thường chứ không chỉ đơn thuần là lớn |
| `build` | Mã nguồn mới hơn đầu ra bản build, mã nguồn chưa từng được build và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ hay không và proxy của nó có kết nối tới daemon được không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; sự lặp lại chiếm ưu thế dù không có một thông điệp đơn lẻ nào nổi bật; các dòng log bị lưu hai lần; một thao tác đang được thử lại vô hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức điều kiện không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ số liệu CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của từng dự án đã đăng ký, đọc trực tiếp từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào phản hồi mà không cần thông tin xác thực và liệu có thể truy cập daemon từ bên ngoài máy chủ này hay không |
| `doctor` | Một kiểm tra bị lỗi do chính nó, để không bao giờ xảy ra khoảng trống kiểm tra âm thầm |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra cho máy đọc (xem bên dưới) |

Mã thoát là `1` khi có bất kỳ phát hiện nào có mức độ nghiêm trọng là `error`, nên lệnh này hoạt động tốt như một cổng kiểm tra CI.

**Ý nghĩa của "no problems found".** Một kiểm tra không thể chạy sẽ được báo cáo tách biệt khỏi một kiểm tra đã chạy và không phát hiện vấn đề gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể truy cập sẽ kéo theo năm kiểm tra không chạy được, và một daemon không phản hồi sẽ kéo theo bảy kiểm tra. Nếu không có phần đó, một khoảng trống kiểm tra âm thầm và một kết quả sạch sẽ được in ra giống hệt nhau, dẫn người vận hành theo hai hướng hoàn toàn trái ngược.

Ở chế độ `--json`, sự phân biệt tương tự được thể hiện bằng hai trường:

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

`ok` nghĩa là "không tìm thấy vấn đề gì"; `complete` nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt một bản cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — như `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, v.v. Một mục `skipped` ghi tên `id` mà kiểm tra đó sẽ báo cáo nếu chạy, hoặc `prefix.*` khi một kiểm tra có thể báo cáo nhiều ID.

`project.config-unloadable` rất đáng để bạn nắm rõ trước khi gặp phải: daemon sẽ từ chối khởi động với một cấu hình mà nó không thể tải, thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà một lệnh `omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn. Kiểm tra này đọc trực tiếp các tệp thay vì hỏi daemon, vì một daemon đang giữ cấu hình được tải từ nhiều giờ trước không thể cho bạn biết tệp đó đã bị chỉnh sửa kể từ lúc đó hay chưa.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các dịch vụ đang công khai, phân tích chi tiết bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Hiển thị đồ thị phụ thuộc DI trực tiếp thay cho thông tin bộ nhớ/dịch vụ |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị vào một token và bao đóng của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các đối số được phân tích cú pháp dưới dạng JSON khi chúng có dạng JSON, ngược lại sẽ là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã được phân giải cho một ứng dụng (sau khi gộp các ghi đè ở cấp dự án, stack và từng ứng dụng) với các giá trị bí mật được che mặc định. Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị bí mật dưới dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục trong nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng các [kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias>` | Kiểm tra các vai trò đang chạy, quan sát của owner và các tiến trình ứng dụng |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên tất cả các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Các chỉ số tổng hợp trên toàn fleet |

Đối với hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, hãy xem [staging và xuất bản gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ mới của lease, epoch và các thao tác bị giới hạn theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong cấu hình
daemon.

## Secret (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng đầu vào terminal ẩn hoặc stdin |
| `omnitron secret set <key> --stdin` | Đầu vào stdin tường minh cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (ẩn giá trị) |
| `omnitron secret delete <key>` | Xóa một secret |

Daemon lưu một envelope đã mã hóa trong kho trạng thái SQLite của nó; tệp
`~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu (migration) cũ. Một daemon đang chạy nắm quyền
ghi vào vault. Một thao tác ghi RPC bị từ chối không bao giờ fallback về việc thay đổi các tệp của nó.

Bỏ trống giá trị để nhập không hiển thị trong terminal, hoặc truyền từ nguồn
an toàn qua stdin. Đầu vào giới hạn ở 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ.
Đầu vào rỗng và việc xung đột giữa tham số vị trí với `--stdin` sẽ bị từ chối. Các giá trị truyền theo
vị trí vẫn tương thích, nhưng sẽ phát ra cảnh báo vì lịch sử shell và tham số
tiến trình có thể làm lộ chúng. `secret get` chủ đích in giá trị ra; chỉ sử dụng
lệnh này khi bạn thực sự muốn xuất kết quả đó.

Giữ các tham chiếu trong cấu hình dự án, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn,
bundle frontend hoặc tham số dòng lệnh. Việc mã hóa khi lưu trữ không loại bỏ
nhu cầu bảo vệ mật khẩu vault, bản sao lưu trạng thái và tài khoản máy chủ.

Triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào tham số lệnh.
Lease triển khai hiện có vẫn kiểm soát các thao tác đó. Cấu hình node
được tạo thực tế trong các tệp riêng tư (0600) để ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của máy chủ đó có thể đọc tệp này. Đầu ra của migration
sử dụng bộ ẩn thông tin chẩn đoán chung, nhưng ứng dụng vẫn phải tránh tự in ra
các giá trị secret. Các migration thất bại hoặc bị gián đoạn không được tự động
thử lại: hãy kiểm tra sổ cái (ledger) của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai và rollback stack {#stack-deployment-and-rollback}

Triển khai một bản phát hành đã build bằng `omnitron stack start <project> <stack> --release <id>`.
Việc quay lại bản phát hành trước đó sử dụng cùng quy trình này với ID trước đó đã được
rà soát. Các bước kiểm tra tiếp nhận (admission), kiểm tra truyền tải áp dụng và trạng thái sẵn sàng vẫn được áp dụng. Đối với stack cục bộ, hãy xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết cách chuẩn bị, chuyển đổi có kiểm soát và rollback.

`omnitron deploy app` và `omnitron rollback` được giữ lại dưới dạng lệnh từ chối: chúng thoát
với mã khác 0 mà không thay đổi ứng dụng. Đường dẫn theo từng ứng dụng trước đây của chúng có thể khởi động lại
mã hiện tại nhưng không thể cài đặt phiên bản được yêu cầu hoặc khôi phục một
artifact trước đó. Các mutation RPC tương ứng cũng từ chối trước khi thay đổi cơ sở dữ liệu hoặc tiến trình.
Không có rollout dạng rolling, blue-green hay canary nào được ngụ ý khi chấp nhận
nhãn chiến lược trong bản ghi lịch sử.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không phân phối hay khởi chạy nó. Để build một bản phát hành
kèm commit mã nguồn, manifest và các cổng kiểm soát (gate), hãy sử dụng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này,
hoặc thu hẹp phạm vi xuống một `[project]` và `[stack]` cụ thể. Hỗ trợ tùy chọn toàn cục `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO /
tùy chỉnh) được cấp phát theo `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi chạy tất cả các dịch vụ hạ tầng |
| `omnitron infra down` | Gỡ bỏ các container thuộc cấu hình độc lập hiện tại và giữ lại các volume của chúng. Tùy chọn cũ `--volumes` bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc quan sát từ xa trên từng node của nó. [Đọc bảng kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem log cho một hoặc tất cả các dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Với `--stack`, xem trước (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`). Nếu không có `--stack` trên hệ sinh thái độc lập, chạy các script `pnpm run migrate` trong workspace theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng cách sử dụng các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu cài đặt độc lập. Đối với các dự án khai báo các stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc gỡ bỏ container. Một node đã tham gia (enrolled) yêu cầu tiếp nhận thông qua giao thức vòng đời cluster. Các thao tác container trực tiếp xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi gỡ bỏ.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Xác thực ngoại tuyến một định nghĩa JSON và đồ thị phụ thuộc của nó. |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế phiên bản đã rà soát của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc phiên bản hiện tại và gửi đi thực thi |
| `omnitron pipeline status <runId> [--json] [--output]` | Kiểm tra các bước, số lần thử, trạng thái và tùy chọn xem đầu ra được lưu giữ |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Các tham số là dữ liệu, không phải nội dung thay thế mã nguồn. Các lần chạy thất bại, bị hủy và bị gián đoạn sẽ tạo ra mã thoát khác 0 cho lệnh kiểm tra trạng thái. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc toàn bộ cơ sở dữ liệu của stack được cấp phát cục bộ khi không truyền đối số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Thu thập nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Thu thập danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các bucket MinIO đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch trình đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch trình |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[loại trừ cơ sở dữ liệu khỏi lịch trình](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch trình đó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm `scheduledDatabaseExclusions`
đã nạp và `excludedDatabases` của từng lượt. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn thu thập cơ sở dữ liệu được chọn.

Sử dụng project và stack tường minh cho các bản sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng đang dừng vẫn có thể được định địa chỉ. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại
project, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc đòi hỏi phải có chính xác
một đích cục bộ đủ điều kiện. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung hợp đồng
Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo độc lập từng đích, bao gồm cả danh sách kiểm kê các bucket
chưa khai báo và các lỗi. Lượt này bao phủ các tài nguyên đã được cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ các daemon từ xa. Danh sách kiểm kê bucket MinIO lấy từ
trường `buckets` đã khai báo của stack. Thao tác thu thập artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng; thông tin xác thực không xuất hiện trong
các đối số lệnh trên máy chủ. Một snapshot chỉ được công bố sau khi truyền tải và xác thực
bản lưu trữ hoàn tất. Thay đổi danh sách kiểm kê trong lúc sao chép, tên đối tượng không được hỗ trợ và các tên
xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn byte hiện tại, không bảo toàn lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hoặc thẻ. Một lượt chạy đầy đủ không phải là một snapshot nguyên tử xuyên suốt các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục ghi đè các
khóa đã lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích đến trước khi tiếp tục các tiến trình ghi.

Các bản dump cơ sở dữ liệu sử dụng một tệp tạm riêng và một thời hạn chung cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Ngân sách truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần dump hoặc khôi phục. Cấu hình giá trị này trên từng daemon như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích đến
được tạo theo chế độ độc quyền; tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa được đồng bộ hóa trước khi xác nhận công bố thành công. Nếu không thể xác nhận việc công bố
hoặc lập chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và lỗi sẽ
nêu rõ đường dẫn tệp cùng trạng thái chưa chắc chắn. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
lỗi xóa tệp sẽ giữ lại tệp nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục;
nó không xác minh rằng một bản lưu trữ có thể khôi phục dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, thu thập không đầy đủ và một lượt thu thập rỗng đều trả về mã thoát CLI
khác 0. Các thao tác thay đổi khôi phục và lịch trình đòi hỏi xác nhận tích cực.
Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu và một chỉ mục rỗng, đồng thời vẫn
hiển thị các stack chưa được bao phủ khi không có bản sao lưu hoặc lịch trình nào tồn tại. Một lượt chạy
theo lịch đã thất bại trước đó vẫn tiếp tục hiển thị cảnh báo trong một truy vấn trạng thái thành công bình thường.

`omnitron backup schedules` báo cáo ngân sách truyền tải cơ sở dữ liệu hiệu lực bên cạnh
các lịch trình và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Ngân sách hết hạn là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Các thao tác khôi phục PostgreSQL bỏ qua tệp khởi động `psql` cá nhân và dừng lại ngay tại lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời hạn đều không hoàn tác các câu lệnh đã áp dụng vào
đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi
theo cách khác.

Việc một Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container của nó đã
dừng. Pipeline báo cáo việc dọn dẹp chưa được giải quyết thay vì khẳng định tiến trình đã kết thúc.
Ngân sách cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền tải S3 và bản lưu trữ Tor có các giới hạn riêng. Cơ chế ghi đè theo từng cơ sở dữ liệu và
xác minh kết thúc exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có từ Omnitron 0.4.13.** Các lệnh này phơi bày hợp đồng thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lần thử sao lưu và khôi phục chưa hoàn tất. Khi truyền một UUID đầy đủ, lệnh
đọc lần thử đó, bao gồm cả lịch sử trạng thái kết thúc của nó. Việc kiểm tra chỉ có quyền đọc.
Hủy bỏ và đối soát yêu cầu quyền quản trị viên và đúng phiên bản sửa đổi
đã được kiểm tra. Một phiên bản sửa đổi cũ sẽ thất bại mà không tự lấy phiên bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một quá trình thực thi đó; nó không bao giờ lặp lại một lần dump hoặc khôi phục.
`cancel` yêu cầu chủ sở hữu dừng lần thử đó và chờ xác nhận có giới hạn thời gian của nó.
Một lần đối soát thành công có thể trả về một bản sao lưu **thất bại**: điều đó có nghĩa là quá trình thực thi đã dừng
của nó được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không rõ trạng thái
trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo biên nhận đầy đủ
trong lỗi JSON. Một lần thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Không lệnh nào nâng cấp
một bản lưu trữ chưa hoàn chỉnh hoặc tự bịa ra ID container khi việc tạo container chưa được xác nhận.

Trong một backend được build với `982499fb`, một lượt truyền tải cơ sở dữ liệu hết hạn mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn
đã trôi qua và quá trình thực thi vẫn cần đối soát. UUID của thao tác liên kết
biên nhận với chẩn đoán của daemon kèm pha truyền tải và số byte của bản lưu trữ.
Trên các bản build cũ hơn, hãy tra cứu lượt chạy theo lịch hoặc lỗi daemon tương ứng
khi biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét một bản sao lưu không rõ trạng thái {#backup-unknown-review}

**Có từ Omnitron 0.4.13.** Khi việc đối soát của executor không thể xác định
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và phiên bản sửa đổi được xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và tệp tạm chưa được giải quyết
vẫn giữ nguyên vẹn. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm quyền cơ sở dữ liệu, trong khi thao tác khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi việc đối soát gốc xác nhận quá trình thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối việc xem xét trong khi nó vẫn sở hữu lần thử hoặc đang chuẩn bị
chuyển giao runtime. `backup operations` tiếp tục hiển thị các lần thử không rõ trạng thái đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
phiên bản sửa đổi mới hơn. Thao tác hủy bỏ và đối soát vẫn giữ các bước kiểm tra kết quả riêng của chúng.

Đối với một controller có trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Nó đòi hỏi tất cả các dịch vụ được quản lý phải được dừng thông qua vòng đời bình thường,
chủ sở hữu đã ghi nhận phải tắt sạch sẽ kèm bằng chứng tiến trình gốc, và một runtime được chọn
có hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng dịch vụ. Hãy chuẩn bị
cửa sổ bảo trì và phương án hoàn tác trước khi đi theo luồng này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một controller đủ khả năng.

Một khi việc xem xét đã được ghi lại, việc chọn runtime, thay thế backend và phục hồi
sẽ từ chối một controller không thể bảo toàn lịch sử và hạn chế khôi phục của nó.
Việc hoàn tác phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
chủ sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định chấp nhận,
không phải là sự sửa chữa cho biên nhận thực thi bị thiếu.

Các lịch trình tồn tại bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon ngừng hoạt động.
Thao tác thu thập, khôi phục và lưu giữ theo lịch đang hoạt động sẽ chặn việc chuyển giao backend. Quá trình chuẩn bị
sẽ tạm dừng tiếp nhận lịch trình, và một lần chuyển giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu trữ.

Omnitron 0.4.9 cũng rào chắn các thao tác `OmnitronBackups.deleteBackup` tường minh.
Việc xóa bản lưu trữ diễn ra bất đồng bộ, vì vậy việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn độc lập với nhau. Việc xóa chỉ được xác nhận sau khi các tệp và
mục nhập chỉ mục của nó đã bị xóa. Khi thất bại, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn giữ lại công việc dọn dẹp chưa hoàn tất.
Việc liệt kê không bao giờ tự hoàn tất ngầm thao tác xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Điều chỉnh số lượng bản sao của một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký các máy vật lý hoặc máy ảo cho các tác vụ trên cụm máy (fleet) và triển khai từ xa. Khác với `remote daemons` — node là các máy đích SSH có thể đang chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Các node đã đăng ký và trạng thái kết nối quan sát gần nhất. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả các node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH khả dụng từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa cụm máy. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, thẻ (tag) và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller phiên bản cũ hơn.

Các công cụ trên trình duyệt và CLI cần diễn giải kết quả kiểm tra node thô có thể nhập `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` cùng các kiểu `OmnitronCheck` / `OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` để các lỗi quá thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm thành `not-installed` hoặc `not-running`.

Đối với xác thực bằng khóa SSH, sổ đăng ký node lưu giữ tham chiếu tệp hoặc khóa riêng tư đã mã hóa. Khi đọc hoặc chỉnh sửa một node, trường này hiển thị **Keep stored key** đối với khóa nội tuyến (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nội tuyến hiện có được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc vẫn được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` ở chế độ chỉ đọc trừ khi có cờ `--restore`. Lệnh này so sánh các mẫu dữ liệu nguồn được lưu giữ với PostgreSQL dựa trên dấu thời gian gốc, giá trị và các nhãn đã chuẩn hóa. Các mẫu khớp nhau được tái sử dụng; các mẫu bị thiếu được khôi phục thông qua giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và nhận giá trị từ `1..2000`; mỗi trang chứa tối đa 256 mục và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được xử lý và một đối tượng `continuation`. Tiếp tục từ `after`, `through` và `epoch` của nó bằng các cờ `--after`, `--through` và `--epoch`. Sau một lần xác nhận thất bại, hãy thử lại với cùng con trỏ (cursor) đó. Việc lặp lại một lần sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới nào.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục chưa xác minh sẽ trả lời như một thao tác không thực thi (no-op). Đối với một node cũ hơn có khoảng trống dữ liệu, hãy chuẩn bị một bản cập nhật tương thích hoặc một maintenance worker đã được rà soát; lệnh này không âm thầm thực thi mã qua SSH. Xem [đối soát dữ liệu lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Dấu nhắc ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị dấu nhắc được che ký tự: nhấn **Enter** để gửi mật khẩu hoặc cụm mật khẩu (passphrase) của khóa, và **Ctrl+C** để hủy mà không làm thay đổi node. Dữ liệu từ pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng được loại bỏ, trong khi khoảng trắng được giữ nguyên. Đầu vào giới hạn ở mức 64 KiB. Các thông tin bí mật không bao giờ được truyền dưới dạng đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trên lệnh `node update`, thông tin bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi `--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node hiện đang xác thực bằng khóa có thể nhận cụm mật khẩu của khóa mà không cần phải lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc sở hữu của thực thể này |
| `omnitron webapp stop` | Dừng Console của thực thể này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ được công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nếu cần mà không thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Lệnh `start` sử dụng socket quản trị cục bộ của daemon đang phục vụ cùng các cổng và chính sách công bố đã cấu hình của nó. Lệnh `status` và `stop` kiểm tra Docker một cách độc lập, do đó một backend gặp lỗi sẽ không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đã được rà soát đang hoạt động sẽ giữ quyền đối với các thay đổi của Console cho đến khi biên nhận của nó đạt đến trạng thái kết thúc. Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ toàn cục `--json`. Đầu ra của lệnh `build` bao gồm `distPath` và `durationMs`; đầu ra tiến trình con của trình build được ghi lại đầy đủ. Lệnh `start` báo cáo trạng thái quan sát được gồm `running`, `healthy`, `port`, `url` và `autoStart`; lệnh `stop` báo cáo `stopped` và `autoStart`. Giá trị `autoStart` bằng null có nghĩa là không có cấu hình daemon đã lưu nào tồn tại để cập nhật. Lệnh `open` chờ trình khởi chạy trình duyệt của hệ thống và báo cáo `browserOpened` cùng thông tin cho biết nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ, không có daemon), `"unknown"` (thao tác container thất bại và có thể đã tạo ra các thay đổi dang dở), và `"applied"` (hành động với Console đã hoàn tất, nhưng một bước tiếp theo, chẳng hạn như mở trình duyệt hệ thống, bị thất bại). Kết quả `applied` không phải là một lần khôi phục (rollback). Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Tình trạng và số liệu thống kê của chỉ mục KB |
| `omnitron kb query <question>` | Thử nghiệm một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, v.v.) |
| `2`  | Không thể kết nối tới daemon |
| `3`  | Xác thực quyền thất bại |

Khi kết hợp với đầu ra `--json`, thông tin này là đủ để điều khiển bất kỳ pipeline CI hoặc agent nào.

## Mẹo sử dụng {#tips}

- **`omnitron --json status | jq ...`** — truyền qua pipe tới `jq` cho mọi tác vụ kiểm tra bằng script.
- **`omnitron logs my-app -f --grep error`** — thu hẹp luồng theo dõi log theo một mẫu đang quan tâm.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong dấu ngoặc kép cho đối số.
- **`omnitron status` trước khi chạy `up`** — kiểm tra xem những gì đang chạy giúp tránh việc khởi động trùng ngoài ý muốn.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp đầu ra được định dạng màu sắc; nó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và runtime. Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực, truyền tải kho lưu trữ artifact và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái hiện tại của các stack, khả năng kết nối tới node và số lượng ứng dụng bên cạnh các lần triển khai gần nhất đã ghi nhận. `--json` mang theo các bằng chứng tương tự. Mã thoát `2` báo hiệu câu trả lời chưa đầy đủ, bao gồm trường hợp danh tính bản phát hành hiện tại không được báo cáo; không được hiểu nhầm là "chưa có gì được triển khai". `release list` và `show` mô tả các artifact trên controller và lịch sử kiểm toán, không phải lời khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung một bước kiểm tra chỉ đọc tường minh đối với các gói lưu trữ được giữ lại, bootstrap và bản build framework được báo cáo của từng stack. Thao tác này không khởi động lại ứng dụng hay làm thay đổi bằng chứng khởi chạy của chúng. Mã SHA-256 và số byte của gói lưu trữ xác định mọi bản phát hành khớp trong danh mục; các thay đổi sửa đổi, kết quả khớp mơ hồ và các backend của node không khả dụng vẫn được hiển thị rõ ràng. Đầu ra JSON lưu các kết quả này trong `installed`, tách biệt khỏi các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán. Một bootstrap khớp chỉ là bước kiểm tra một phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đang được nạp. Thao tác này khả dụng cho người dùng có quyền xem (viewer) và bị giới hạn bởi số lượng node, gói lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ quản lý tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được sinh tự động vào vault; `--show` và `--census` dùng để kiểm tra tài khoản. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò và phần triển khai công cụ của mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Mặc định đọc khóa bảo trì của gateway. `on --minutes 15` thiết lập khóa có giới hạn thời gian; `off` giải phóng khóa. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và mã băm (digest). Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một lô triển khai và bắt đầu quá trình thẩm định (qualification). `--stage` phân phối các bản build tương ứng trong danh mục. `--apply` gửi kế hoạch sau khi mọi node đạt chuẩn. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu có tính lũy đẳng. |
| `omnitron fleet rollout apply <id>` | Bắt đầu bản cập nhật backend được quản lý đã qua rà soát theo đúng thứ tự trong kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi tiến trình. |
| `omnitron fleet rollout reconcile <id>` | Đối chiếu kết quả chưa chắc chắn với bằng chứng hiện tại trên node. |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Hãy bắt đầu với `--dry-run`; `--keep` điều khiển số lượng phiên bản được giữ lại. Cây thư mục làm việc chưa sạch yêu cầu cờ `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một secret trong vault mà không in giá trị ra màn hình. `--bytes` nhận giá trị 16–1024, mặc định là 32; `--encoding` nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa trong vault mà không in ra màn hình. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo một cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi ở control-plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục trang kế tiếp bằng `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ cùng lúc. `--limit` nhận giá trị 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện thống kê rà soát, `--leftovers rehearse` xem trước việc xóa trong các giao dịch được hoàn tác (rolled-back), và `--leftovers apply` yêu cầu xóa và commit thay đổi. Hãy kiểm tra bản thống kê rà soát và chính sách của dự án trước khi áp dụng việc dọn dẹp.

Các biên nhận kế hoạch cụm máy (fleet plan receipt) công bố `backupOperations` của từng mục tiêu. CLI và Console hiển thị ID, bản sửa đổi (revision) và tài nguyên của chúng trước khi áp dụng kế hoạch. Các gói lưu trữ đã hoàn tất vẫn khả dụng. Một lần thử đã kết thúc không cần hủy bỏ; các lần thử đang hoạt động mới hoặc đã thay đổi yêu cầu một lần rà soát mới. Cơ chế khôi phục tự động không mang quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và ingress của máy chủ {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục việc
kích hoạt bundle từ biên nhận của nó. Sử dụng biên nhận được tạo bởi thao tác
tương ứng; khôi phục không phải là một bản phát hành mới hay lệnh để triển khai
các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc quyền sở hữu của máy chủ một cách
độc lập với các stack ứng dụng. `status` đọc generation đã cấu hình và generation
thực tế quan sát được; `recover` khôi phục một lần xuất bản bị gián đoạn. Các
thao tác điều khiển bằng manifest sử dụng generation kỳ vọng cho kiểm tra
compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè trạng thái mới hơn của
chủ sở hữu. Tham khảo `omnitron infra ingress --help` để xem các thao tác khả
dụng và cung cấp manifest JSON thuộc về máy chủ và chủ sở hữu dự định.

Đối với một khung thời gian bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS
và các cổng dành riêng của chủ sở hữu, đồng thời sử dụng `[{ "path": "/", "deny": 503 }]`
cho các vị trí của từng route. Kiểm thử hợp lệ và áp dụng trước khi thay đổi các
dịch vụ hoặc static mount của chủ sở hữu đó. HTTPS trả về `503`, `Retry-After: 60`
và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên các route của họ.
Giữ lại generation trước đó và phiên bản chủ sở hữu khi bảo trì cho
`infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng nội bộ
vượt qua. Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi các tiến
trình hay dữ liệu ứng dụng. Trạng thái bảo trì được duy trì qua các lần khởi động
lại daemon cho đến khi có một lần xuất bản hoặc khôi phục tường minh.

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

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Không gian làm việc SSH](./terminal.md) để biết về các host pin được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký đã được rà soát trên máy chủ cấp phát ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký đã ký công khai. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh mục tài khoản an toàn, kèm con trỏ tiếp tục |
| `omnitron access create` | Tạo tài khoản với mật khẩu đọc từ lời nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò theo cơ chế compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay máy chủ |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng `--version` thực tế quan sát được. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp lưu trữ hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và cách khôi phục.

JSON của lệnh dừng/trạng thái stack bao gồm một trường `stopOperation` bền vững kèm xác nhận theo từng node.
Phản hồi bị mất được coi là chưa xác nhận, và CLI sẽ thoát với mã lỗi cho đến khi mọi node bắt buộc đều xác nhận đã dừng.
Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops) để biết về việc thử lại,
các liên kết cấp phát hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — nhiệm vụ của từng thành phần
- [Daemon](./daemon.md) — những gì `up` / `down` thực sự thực hiện
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi
  lệnh CLI nhắm tới
- [Console](./console.md) — giao diện GUI tương đương
