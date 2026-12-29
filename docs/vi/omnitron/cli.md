---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tài liệu tham khảo CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra phạm vi được phê duyệt trong một lần xem xét và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# Tài liệu tham khảo CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và di trú
thực thi trong tiến trình CLI; các tác vụ di trú ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong một gói đã phát hành.

## Kiểm tra nút đang chạy {#check-a-running-node}

Bắt đầu với các kiểm tra chỉ đọc. Thay `edge` bằng một tên từ danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần xem |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ nút đã được cập nhật chưa? | So sánh gói và Git commit trong từng hàng backend, owner và guardian. Một lần chuyển giao backend có thể để lại các vai trò khác ở bản build trước đó. |
| Dữ liệu quan sát có còn mới không? | Kiểm tra **Owner RPC**, độ trễ thời gian của quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng cửa sổ terminal của bạn và đọc các hàng tiến trình được thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận trạng thái sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng các thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này
chỉ định dạng các lệnh chỉ đọc. Các tên được giữ nguyên trong trình duyệt của bạn.
Hãy tự chạy lệnh kết quả đối với controller đích.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu bằng một ảnh chụp trạng thái (snapshot), sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình đó. Đổi `reports` và `dev` thành dự án và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể trực tuyến giữa hai lần quan sát.
CLI kiểm tra thế hệ (generation), PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Một sự thay đổi danh tính sẽ
bắt đầu một cặp quan sát mới. Hết thời gian chờ (timeout) sẽ giữ nguyên stack không thay đổi.

Nếu thiếu một điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi động. Đối với truyền tải từ xa, hãy so sánh thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON cho máy đọc; tắt spinner và định dạng trang trí   |
| `--version`                               | In phiên bản CLI                                       |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi
nạp hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và bí danh (alias).

Một lệnh JSON đã khai báo nhưng trả về mà không có kết quả sẽ báo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra của chúng
và xả sạch stdout cùng stderr trước khi thoát, nhờ đó các bản xuất nhật ký lớn vẫn toàn vẹn
khi được pipe sang một tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Danh mục lệnh {#command-index}

| Nhóm | Các lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Giám sát ở cấp hệ điều hành** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Build và phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Phê duyệt bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán** | `doctor`, `inspect`, `exec`, `env` |
| **Schema cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Bí mật (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nút (Nodes)** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Ứng dụng web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` thu thập tường minh các khai báo phụ thuộc
khởi động (bootstrap dependency declarations) vào SQLite riêng mà không khởi động ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi vẫn
giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho người xem (viewer).
Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời gian nguồn/thu thập và
các cảnh báo phạm vi bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các khai báo
của một bản ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` đọc vị trí đặt (placement) đã cấu hình, mong muốn và quan sát được.
`export` ghi JSON khả chuyển; `draft <project> <stack> <file>` lưu một bản nháp
có bảo vệ phiên bản (revision-protected); `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận đích đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy
migration. Xem [xem xét topology, quyền hạn và giới hạn](./topology.md).

## Di trú cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn một cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu
của daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` hoàn tác (roll back) một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Lệnh `up` và `down` trực tiếp yêu cầu một bản cài đặt độc lập (standalone). Đối với thay đổi schema trên controller dạng cụm, hãy sử dụng quy trình backend schema đã được xem xét. Xem [cấu hình di trú và khôi phục](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo liệu daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> --check` xác thực một bản ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh này chỉ thay thế backend ở chế độ thường trú.
`backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi ngừng sử dụng bản cũ;
`backend recover <checkpoint>` từ chối chiếm quyền một backend đang chạy không liên quan; lệnh này có thể đối soát một bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn.
Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong lúc API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend.
Đối với cài đặt người dùng macOS được quản lý có nguồn chuẩn bị đã khôi phục từng công bố chứng chỉ sẵn sàng rồi thoát ở trạng thái tạm giữ `unconfirmed`, hãy chạy
`omnitron --json backend recover --certified-source --check` để kiểm tra bản ghi đã chứng nhận và `omnitron --json backend recover --certified-source --review <sha256>`
để cấp phép tiếp tục trên cùng bản phát hành mà không kết hợp với tham số checkpoint hoặc các cờ khôi phục khác. Việc truyền `--review` cùng một checkpoint theo vị trí sẽ bị từ chối để thao tác kiểm tra không thể vô tình thực thi quá trình khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ vĩnh viễn mà không kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của bản cài đặt đó. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này cam kết lựa chọn sau khi sẵn sàng và giữ lại bản rollback. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy bám theo CLI đã chọn trong khi vẫn giữ lại bootstrap quản lý riêng biệt để phục vụ khôi phục. Nếu một lần cập nhật trước đó để lại trình khởi chạy ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Thao tác này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Lệnh này không chọn một backend khác hay khởi động lại dịch vụ hoặc ứng dụng, và sẽ từ chối nếu có một quá trình kích hoạt chưa hoàn tất. Các lệnh xem trợ giúp và phiên bản thông thường đọc lựa chọn nội bộ mà không lặp lại toàn bộ quá trình kiểm duyệt artifact backend; các lần khởi động và chuyển đổi backend vẫn xác minh đầy đủ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối với instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả sẽ xác định bản phát hành hiện tại, bản phát hành được đề xuất và phạm vi migration. Bạn có thể chạy kiểm tra này khi các ứng dụng đang trực tuyến. Quá trình lựa chọn sẽ lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ bảng đăng ký migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và các bản cài đặt không có vai trò được quản lý đã xác thực sẽ so sánh cả hai bảng đăng ký. Các migration của worker bị thay đổi đòi hỏi một quá trình chuyển đổi dữ liệu riêng biệt. Một lần kiểm tra cold-selection thành công không khẳng định khả năng tương thích với owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc rà soát chuyển đổi nóng backend yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã rà soát, bản tóm tắt cấu hình (digest) và các lần thử sao lưu chính xác. Khi áp dụng, hệ thống chỉ có thể hủy các lần thử thuộc quyền sở hữu đó thông qua các bản sửa đổi journal của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng sử dụng bản cũ; việc rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lần thử sao lưu mới sẽ chặn quá trình chuyển đổi. Một lệnh nâng cấp độc lập thực hiện kiểm duyệt mới ngay trong lệnh đó; một lệnh `--check` riêng biệt chỉ là kiểm tra, không phải phê duyệt lưu trữ lâu dài. Các kế hoạch fleet và local-sync giữ lại thẩm quyền đã rà soát của chúng xuyên suốt các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi nội bộ. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó trong khi vẫn giữ lại execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu chính và lưu một kế hoạch cho các bổ sung tương thích đã được rà soát tường minh. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn chính phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu đúng kế hoạch đã áp dụng đó cho một lần nâng cấp hoặc rollback giữa hai bản phát hành đóng gói (sealed release) của nó. Các cầu nối cũ (legacy bridge), định nghĩa bị thay đổi, cơ sở dữ liệu ngoài và các chuyển đổi schema của node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` cho phép thực hiện lựa chọn nguội (cold selection) sau khi phần mở rộng cơ sở dữ liệu chính đã được áp dụng từ trước. Lệnh này kiểm tra biên nhận đã công bố nội bộ, các bản phát hành đóng gói gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau đó phải có cây migration của master và node giống hệt mục tiêu của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt một phần mở rộng mới. Việc lựa chọn thực tế vẫn yêu cầu backend và owner phải đang dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi một thao tác khác vẫn chưa được giải quyết.

Hãy dùng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời đã khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi một quá trình chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau sự cố execution-owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch sẽ có thể để lại các tiến trình ứng dụng vẫn còn sống. Một owner mới không thể tiếp nhận các handle tiến trình gốc của chúng, và quá trình khởi động thông thường sẽ từ chối một biên nhận thoát không sạch sẽ trong cùng phiên khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải (drain) cũng như rollback dành riêng cho node trước khi dừng các ứng dụng còn sống.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục nội bộ. Hãy cung cấp mọi
PID của ứng dụng, worker và tiến trình con đã ghi nhận trước sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch này gắn kết vòng đời tiến trình, phiên khởi động của máy chủ, các dịch vụ đã cấu hình, journal của controller và biên nhận owner thoát không sạch sẽ. Linux cũng ghi nhận các cgroup đã cấu hình; macOS ghi nhận miền launchd, phiên khởi động gốc, các tiến trình con quan sát được và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong nội bộ; nó không mở SQLite, không dừng dịch vụ và không gửi tín hiệu tới ứng dụng. Các kế hoạch bị thay đổi hoặc kế hoạch cũ chưa niêm phong đòi hỏi phải chuẩn bị lại từ đầu.

Sau khi thực hiện quá trình rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã dừng hẳn, cả hai dịch vụ đã cấu hình phải dừng, các nhóm sở hữu quan sát được phải trống, mọi vòng đời đã ghi nhận phải chấm dứt và các socket thực thi không còn trong kernel. Các quan sát không xác định hoặc không đầy đủ, cấu hình bị thay đổi, journal, phiên khởi động hoặc kế hoạch bị thay đổi sẽ khiến việc khôi phục bị từ chối. Chỉ có socket của owner cũ đã được chứng minh là hết hiệu lực mới được phép xóa. Biên nhận thoát không sạch sẽ ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để giả mạo một lần tắt máy sạch sẽ.

Trên macOS, bằng chứng này bao phủ các danh tính đã cung cấp, các tiến trình con quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách ra và đổi tiến trình cha mà chưa từng được ghi nhận trong nhóm đó thì không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm cả các tiến trình con được ghi nhận độc lập và kiểm tra kỹ quá trình rút tải; không coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc bằng `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động (boot fence) của macOS sử dụng `kern.bootsessionuuid`, được dùng chung với việc kiểm tra vòng đời tiến trình. Chuỗi `kern.boottime` cũ có thể bị trôi trong khi cùng một kernel vẫn đang chạy; dấu thời gian thay đổi không bao giờ chứng minh rằng máy đã khởi động lại. Một biên nhận cũ không sạch sẽ cần được đối soát tường minh ngay cả khi nội dung văn bản của nó khác đi. Một kế hoạch mới sẽ gắn kết với UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch sẽ vẫn đủ điều kiện để khởi động bình thường. Các danh tính trình ghi log cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi xác định được tiến trình gốc đã chấm dứt.

Một owner thay thế tương thích sẽ tiêu thụ xác nhận này một lần dưới khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc. Node giữ lại bộ mô tả tệp đã khóa sau khi trình trợ giúp thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi công bố xác nhận cuối cùng bị lỗi. Các bản ghi nội bộ này bảo vệ khỏi các xung đột ngẫu nhiên và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch sẽ. Không nên cam kết rollback vô điều kiện về tệp thực thi cũ sau một sự cố owner khác. Cơ chế tự động tiếp nhận các tiến trình mồ côi chưa được triển khai.

Xem [các yêu cầu, chuyển đổi lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` đảm nhận việc xác minh artifact gốc. `omnitron runtime update`
đảm nhận quá trình chuyển đổi đã được rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã đóng gói kín, liên kết, bit thực thi và khả năng tương thích với máy chủ mà không thực thi bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi lại bản cài đặt hiện tại, các stack được chọn, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Cung cấp digest cũng sẽ kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một bản ứng viên đang phục vụ đã được quan sát đầy đủ mà không cần dừng, khởi động hoặc phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng quyền tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau khi chuyển đổi tiến trình |
| `omnitron runtime update reserve <directory>` | Đăng ký một workspace build tạm thời dưới khóa dọn dẹp cục bộ trước khi build |
| `omnitron runtime update discard <directory>` | Giải phóng và xóa một workspace build tạm thời đã đăng ký khi không còn cần thiết |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để xuất các sự kiện tiến trình phân tách bằng dòng mới ra
stderr trong quá trình chạy `omnitron --json runtime update`. Với phạm vi phát triển không thay đổi
trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đạt chuẩn tiếp theo thông qua `local-sync`.

Để theo dõi tiến trình trong lúc cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon đang ngừng hoạt động hoặc bản ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào mỗi pha.
Để lấy đường dẫn thực thi đã xác minh, hãy truy vấn `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi trả về, các điều kiện sẵn sàng và giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau khi nhận phản hồi bị gián đoạn; không
lặp lại một thao tác chưa chắc chắn. Nếu bản ứng viên đã phục vụ đúng trạng thái
được rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục cache phải là riêng tư đối với người dùng hiện tại. Xec tái sử dụng một runtime
đã xác minh cho cùng commit và trình tạo Node gốc; một bản checkout có thay đổi đòi hỏi
phải chuẩn bị mới. Trong bản checkout phát triển, nó cũng tự tìm bản release build cục bộ
đã hoàn tất khớp chính xác với commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, không cần build lại, sao chép archive hay
gửi yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại khi xác minh thay vì âm thầm
lùi về một bản build khác. Quá trình chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của đích đã xác minh. Việc tái sử dụng kiểm tra danh tính, quyền hạn,
quyền sở hữu và thời gian thay đổi của từng mục mà không cần đọc lại cùng một nội dung. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục lại các byte cũ không thể làm nó có hiệu lực trở lại.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn được tuần tự hóa và
SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn package độc lập. Quá trình cài đặt flush
đồng thời tối đa 16 tệp thông thường, sau đó đến các thư mục sau khi các mục con bên trong đã xong. Mỗi
pha đều chờ các thao tác I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và việc cài đặt
chỉ phát hành sau khi xác minh và tính bền vững thành công. Các giới hạn này giúp giảm
tác vụ tuần tự mà không làm thay đổi cơ chế tiếp nhận sao lưu, trạng thái đang chạy hoặc rollback.

Trong các bản build kho mã Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đóng gói kín được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
build tạm thời. Hãy giữ nguyên `OMNITRON_DEV_CACHE` khi kiểm tra việc dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng ký,
lần thử xóa gần nhất và bất kỳ lỗi nào. Sau khi bị gián đoạn, chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Worker sẽ kiểm tra danh tính của
thư mục và khóa build trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn luôn khả dụng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị ở chế độ chỉ đọc đối với các tác vụ đang chạy. Kế hoạch của nó nêu chính xác
các lượt sao lưu thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các thao tác khôi phục,
kết quả chưa xác định và các thao tác không xác nhận được quyền sở hữu cục bộ vẫn chặn
việc tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu cho đến bước
xác minh cuối cùng. Khi chạy `apply`, tình trạng kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi
tiến trình; kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện
sức khỏe vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Các bản xem trước hạ tầng khởi động nguội sẽ xác thực các thế hệ gateway từ bản checkout dự án được giữ lại
và gắn nhãn các trường hợp từ chối bằng mã `issue` định kiểu
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), nhờ đó một dịch vụ ngang hàng không khỏe mạnh hoặc chưa xác minh
được báo cáo tách biệt khỏi chính gateway.
Điều này không làm cho việc luân chuyển worker tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Bản snapshot khởi động lại riêng tư giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh
ý định khởi động lại chỉ loại trừ dấu thời gian `loadedAt` của dự án, nên việc nạp lại các định nghĩa
giống hệt nhau không làm mất hiệu lực kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các bản release được chọn và danh tính chủ sở hữu/kiểm kê vẫn bị ràng buộc.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, bộ theo dõi nguồn,
các định nghĩa khởi chạy được giữ lại, Console và các container gốc trong cùng một thời hạn 15 phút.
Một quan sát khởi động hoặc sẵn sàng đang chờ rõ ràng có thể ổn định trong khoảng thời gian
đó. Ý định bị thay đổi hoặc quyền sở hữu bên ngoài sẽ bị từ chối ngay lập tức. Việc mất dữ liệu đọc hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một
bản ứng viên có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối chiếu toàn bộ
trạng thái đang phục vụ, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động chưa chắc chắn.

Một CLI được build với `af43c7e3` sẽ báo cáo thời hạn đã hết trong `details.timeoutMs`.
Khi một phân hệ cung cấp một quan sát đang chờ, `details.lastObservation`
sẽ xác định giai đoạn, lý do và mọi PID được báo cáo. Lý do tương tự cũng xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ở chế độ ngoại tuyến. Một quan sát `console`
có thể xác định một đợt phát hành Console đang chờ. Một quan sát `applications` có thể
chỉ rõ tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận trạng thái `draining`. Trong các bản build có chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console hiện tại và các ứng dụng vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản build được gắn của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
bắt đầu và hoàn tất cấp phát trong `consoleAllocation.target`. Ngay khi Console cũ
giải phóng địa chỉ của nó, controller sẽ khởi động chính container đó và đọc
dấu build của nó qua HTTP. Phản hồi Docker bị mất sẽ được đối chiếu dựa trên ID đã ghi lại.

Trên một thực thể macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn đang giữ tên và cổng của Console. Trong
trường hợp đó, bản cập nhật báo lỗi `The canonical Console belongs to another
allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự cũng có thể chặn quá trình khôi phục
trên bản build này. Hãy kiểm tra ID gốc trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build đang được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Hãy giữ nguyên container hiện có và cấu hình của nó
cho đến khi danh tính phục vụ được xác lập.

Trình điều phối được build với `d1068168` xác minh container nào đang giữ
tên công khai sau khi tắt dưới sự giám sát. Nó giải phóng bản tiền nhiệm đã được rà soát
bằng Docker ID đầy đủ của bản đó trước khi khởi động controller được chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó thông qua cùng biên nhận thu hồi. Một
container khác đang giữ tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một cấp phát đã sẵn sàng
vẫn giữ nguyên thời điểm lần đầu tiên nó sẵn sàng.

Khi tiếp nhận, controller tạm dừng các bản sao lưu mới và có thể hủy các lượt
chưa hoàn tất được liệt kê trong kế hoạch. Một lượt đã hoàn tất sẽ được ghi nhận mà không
chạy lại. Sau đó, controller
yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lượt sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
đều yêu cầu một lần rà soát mới. Controller đang phục vụ công bố
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng được duy trì qua quá trình thay thế backend: controller mới đọc cùng biên nhận
cập nhật gốc trước khi khôi phục các lịch trình và tiếp nhận các tác vụ sao lưu. Các lịch trình đã lưu
sẽ tiếp tục sau khi trạng thái `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong thời gian giữ tạm dừng, một trình quan sát theo phạm vi duy nhất sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu chưa rõ ràng hoặc ghi đè các lịch trình của
người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường JSON
`admission` của nó bao gồm digest/pha cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu việc tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ tự giải phóng trạng thái tạm dừng của nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Việc mất xác nhận
giải phóng sẽ để lại `draining` trong biên nhận. Việc khôi phục pha đó chỉ
giải phóng quyền tiếp nhận của cùng kế hoạch đó, mà không dừng hoặc khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend rollback cũng phải hỗ trợ khởi động stack đã được rà soát, trừ khi mọi stack
đều đã có bản rà soát bảo toàn hạ tầng được lưu khớp chính xác. Việc cài đặt một bản
ứng viên mới không bổ sung khả năng này cho runtime trước đó. Đối với một bản
cài đặt cũ hơn, trước tiên hãy kiểm tra chuyển đổi chỉ dành cho backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi quá trình chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend giúp bảo toàn owner và các ứng dụng; kế hoạch cục bộ tiếp theo
sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để phục vụ việc rollback owner.
Xem [chuyển giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo chương trình nhập `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về hàm kiểm tra `assertUnchanged()` cho một snapshot hệ thống tệp
đã xác minh (`RuntimeArtifact`). Một snapshot bị thay đổi sẽ làm mất hiệu lực của
bằng chứng; nó không phải là sự cấp phép lâu dài để thực thi hoặc kích hoạt.

## Theo dõi quá trình triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu release ID và bên nhận với thao tác bạn đang theo dõi. Quá trình truyền tải hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và tình trạng hoạt động của từng thế hệ (generation) trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit của project và framework được ghim. Kiểm tra tệp đầu ra của lệnh trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Giữ riêng tư đầu ra này. Dùng `omnitron pipeline status <runId>` để xem một lượt thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy registry ứng dụng đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với bản phát hành quay lui, commit probe và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra chấp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo xem mục tiêu có chấp nhận bản phát hành này hay không. Rà soát các yếu tố chặn trước khi dừng bất kỳ thành phần nào. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên hãy kiểm tra lượt chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận (receipt). Chỉ riêng việc thiếu phản hồi không thể cho bạn biết bên nhận đã hành động hay chưa.

- Đối với một bản phát hành đã chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, mã băm `--manifest` và `--node-id` ban đầu. Lệnh này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm một bản sao nào khác.
- Đối với thao tác dừng hoàn toàn, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Đối chiếu `--operation`, `--source-node` và `--source-host` với thao tác dừng đã rà soát.
- Đối với bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng đã bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy sử dụng `omnitron fleet rollout inspect-stage-fence <node>` với trình kiểm tra đủ điều kiện. Lệnh tương ứng cho quản trị viên Linux là `omnitron service inspect-stage-fence`. Lưu giữ kết quả quan sát và xác minh bằng chứng về host cũng như việc khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát trình cài đặt đã ngừng hoạt động và lease của nó. Chỉ thu hồi lease đã được rà soát trên instance đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của bước này cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ chạy nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                |
| ---------------------------- | ------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`           |
| `-p, --project <name>`       | Tên project ban đầu (mặc định: tự động phát hiện từ CWD) |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc supervisor            |
| `--no-infra`                 | Bỏ qua bước cấp phát hạ tầng Docker                     |
| `--no-watch`                 | Tắt tính năng theo dõi tệp trên toàn daemon             |
| `--master`                   | Chạy lần đầu: cấu hình làm master trong một cluster     |
| `--slave [host:port]`        | Chạy lần đầu: cấu hình làm slave; tùy chọn địa chỉ master |
| `--webapp` / `--no-webapp`   | Bật hoặc tắt tự động khởi động giao diện console        |

Khởi động ở chế độ foreground trả quyền điều khiển về cho vòng đời daemon, không phải cho trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan xử lý việc tắt tiến trình đó. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và kết thúc mà không khởi động controller thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách tuần tự mọi project, stack và
container hạ tầng được quản lý thuộc quyền sở hữu của bản cài đặt độc lập này. Hỗ trợ cờ toàn cục
`--json` và trả về mã thoát khác 0 nếu quá trình tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính sẵn sàng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang chạy và đang chờ,
cùng khả năng hỗ trợ xuất bản lên kho lưu trữ dùng chung (shared-store). Hỗ trợ `--json` cho các cổng kiểm soát CI hoặc
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của controller, tùy chọn giới hạn cho một `[project]` đã đăng ký.
Hỗ trợ `--json` cho các client agent hoặc CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một tác vụ build theo ID, bao gồm các cổng kiểm soát (gate), tiến độ và lỗi gần nhất.
Truyền `--follow` để theo dõi các chuyển đổi giai đoạn cho đến khi tác vụ ổn định kết thúc; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không làm ảnh hưởng đến các slot do
các project khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp nhận triển khai cho một stack cục bộ hoặc từ xa bằng
cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và
trả về mã thoát khác 0 nếu bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--prepared <digest>` | Kiểm tra lại chính xác một nguồn thay thế đã chuẩn bị trước |
| `--recovery-release <id>` | Rà soát một bản phát hành quay lui đủ điều kiện cho các thao tác ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy đánh giá chất lượng (qualification) gốc cho bản phát hành khôi phục |
| `--recovery-probe <commit>` | Commit Git đầy đủ của probe khôi phục ứng dụng đã được kiểm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và quyền chấp nhận ghi lần đầu cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra ghi lần đầu |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
khác 0 nghĩa là daemon đã dừng hoặc không thể kết nối. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng ngay tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không
thực hiện rút tải ứng dụng tuần tự; hãy kiểm tra các tiến trình đang chạy và biên nhận
của owner sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ thường trú (resident),
owner giữ cho các ứng dụng chạy trong khi guardian độc lập giám sát
backend. Ở chế độ gắn kết (coupled), daemon cũng sở hữu các tiến trình ứng dụng, vì vậy lỗi
của nó có thể làm gián đoạn chúng. Việc giám sát của hệ điều hành và giám sát ứng dụng có
các trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron service install` | Đăng ký giám sát của hệ điều hành; chế độ thường trú yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng các tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên biệt công bố bản ghi giám sát đã kiểm tra của mình và giữ lại bản ghi tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ rà soát, cài đặt hoặc khởi động cặp systemd chuyên biệt. Việc cài đặt và khởi động yêu cầu bản rà soát chính xác. |
| `omnitron service uninstall` | Dừng daemon được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Kiểm tra xem hệ điều hành có đang giám sát hay không và báo cáo trạng thái từ hệ điều hành |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime niêm phong đã chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh thông qua mã SHA-256 đầy đủ của nó. Tệp thực thi
gốc và các năng lực được khai báo của nó phải đáp ứng backend đã chọn. Cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau quá trình tắt
đã được rà soát. Lặp lại `service install --prepare` trong khi đang dừng để rà soát các vai trò
đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc về cùng một instance, thư mục thực thi,
phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn
nguyên vẹn, bao gồm các secret không có mặt trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ từ chối quá trình chuẩn bị. Việc cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác
runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh; chỉ thiếu
PID thôi là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hay
nâng cấp năng lực của một owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ thường trú) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ thường trú) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ thường trú) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ thường trú) |

**Việc khởi động lại chỉ áp dụng khi gặp sự cố (crash-only)**, do đó `up` và `down` vẫn giữ nguyên ý nghĩa
vốn có. Lệnh `omnitron down` tuần tự thoát với mã 0 và giữ nguyên trạng thái dừng; sự cố
crash hoặc `SIGKILL` thoát bất thường và sẽ được khởi động lại
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không làm mất đi khả năng sử dụng lệnh `down` của
bạn.

Ở chế độ gắn kết (coupled), trình giám sát chạy cùng tệp `daemon-entry.js` mà `omnitron up`
phân nhánh — một luồng mã nguồn daemon với hai trình khởi chạy — và điểm vào đó
giữ một cơ chế bảo vệ PID đơn thể (single-instance), vì vậy cả hai không bao giờ có thể cùng
gán lắng nghe đồng thời.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng nguồn sẽ làm mới các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ được phân giải lại ngay cả khi các tệp nguồn của ứng dụng không thay đổi. CLI và RPC chỉ báo thành công đối với các ứng dụng đã được xác nhận đang trực tuyến; hãy kiểm tra lần khởi chạy bị lỗi hoặc đang tiến hành trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace của consumer và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng bản dựng đã xác minh mà không cần dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi động một working tree cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` cho một lần chạy duy nhất. |
| `omnitron sdk status [--stack <name>]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các thế hệ owner hiện tại của nó với các biên nhận làm mới đã ghi nhận. Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại nó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được tiếp nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK cố định đã được rà soát kèm theo các artifact rollback tường minh |
| `omnitron sdk vendored` | Khôi phục các bản lưu trữ SDK đã commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các gói bắc cầu của chúng |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK và liên kết phụ thuộc đã được giữ lại mà không cần dựng lại hoặc cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển mang tính cục bộ trên máy. Trình theo dõi chạy ở tiền cảnh của `sdk dev`; việc lưu lựa chọn không tạo trình theo dõi nền. Hãy giữ lệnh đó tiếp tục chạy hoặc khởi động lại nó sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được giữ lại với quyền sở hữu tệp đã xác minh và các ứng dụng nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Lệnh từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra mà quyền sở hữu của chúng chưa được ghi nhận trước khi một quá trình dựng hoặc cài đặt bị gián đoạn. Quá trình khôi phục sẽ khôi phục các byte và liên kết; nó không khởi động lại các ứng dụng hay chứng nhận mức độ sẵn sàng của chúng. Hãy kiểm tra `sdk status` và trạng thái stack đã rà soát trước khi tiếp tục làm việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào bản dựng Turbo hiện tại, native Node producer và các digest đầu ra. Lệnh chỉ báo cáo bản dựng là hiện hành khi chúng khớp với checkpoint bản dựng đã lưu. Mã nguồn hoặc phụ thuộc thay đổi, bản dựng chưa hoàn tất hoặc checkpoint cũ hơn đòi hỏi `sdk dev` phải dựng lại; việc kiểm tra không bao giờ cài đặt, dựng hoặc khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã xác nhận, `sdk status --stack` cũng xác minh các thế hệ ứng dụng mới được tạo bởi chuỗi cập nhật runtime `local-sync` đã được chấp nhận (sử dụng đường cơ sở chỉ đọc `registrySdk` do `runtime update prepare` đính kèm khi một `registeredPath` được liên kết phân giải tới `root` vật lý của nó và các thế hệ đang phục vụ, ID owner, ID dừng được giữ lại và danh mục khớp nhau xuyên suốt các bước prepare, admit, restore và accept). `registrySdk` chỉ là bằng chứng đường cơ sở cho `sdk status --stack` — nó không bao giờ làm thay đổi biên nhận cài đặt hay cấp quyền chọn, khôi phục, đối soát hoặc di trú SDK, và không thể được cấp bởi kế hoạch bị hủy, rollback, thao tác dừng/khởi động thông thường, `preservationRenewal` hoặc checkout bị thay đổi. Trong quá trình giữ lại SDK, các dòng tiến trình báo cáo số tệp thông thường, liên kết tượng trưng và MiB logic đã hoàn tất tối đa một lần mỗi 2 giây (và một lần tại `verify`).

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào bản dựng trong Turbo, bao gồm trình tạo mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử được phát hiện, các thay đổi được gộp lại và các chỉnh sửa thực hiện trong khi dựng sẽ được xử lý sau đó. Đầu ra được tạo và các phụ thuộc đã cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy bỏ sẽ đóng các trình theo dõi và đợi bản dựng đang hoạt động hoàn tất ổn định.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* là một kho lưu trữ với nhiều stack được đặt tên. Đăng ký kho lưu trữ một lần; các cấu hình thư mục con đóng góp các stack cho owner đó. Xem [dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một kho lưu trữ một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` bảo toàn một namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành đăng ký độc lập mà không cần khởi động lại ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phụ thuộc đã cấu hình và cảnh báo độ phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét các bootstrap ứng dụng và báo cáo yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong dự án (các giá trị thường gặp: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Liệt kê tất cả stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa bỏ một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID tác vụ và ID release (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi động |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local). Giữ nguyên trạng thái đang dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với thao tác [tải lại Lua gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được bảo toàn (`--revalidate` kiểm tra sau khi khởi động lại Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Xét duyệt thay đổi gateway cục bộ sau lần khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải một release còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích và chuẩn bị sẵn các tệp lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi động stack. Một release được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi động sau sẽ tái sử dụng lựa chọn đó. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi động một stack cục bộ đã dừng từ mã nguồn đã đăng ký và xóa lựa chọn release của nó. Các stack chỉ dùng release sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Khôi phục release được giữ lại trên các node trong một lần dừng cụm đã xác nhận. Kết quả một phần hoặc chưa xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Mặc định sẽ dừng các ứng dụng và container, đồng thời giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng nhưng vẫn bảo toàn các container và quyền sở hữu. Sử dụng cùng chế độ và digest khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (các container, cổng) |

Thao tác dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động khôi phục ứng dụng và bảo toàn release đã chọn. Việc khởi động lại backend hoặc owner sẽ không tự khởi động lại ứng dụng; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, quy trình xét duyệt, rào chắn thực thi và biên nhận theo từng node. Một node từ xa đời cũ không thể xác nhận việc giữ lại sẽ chặn quá trình chuẩn bị thay vì nhận phương án dự phòng mang tính hủy diệt. Xem [dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu chính các container đó đã hoạt động bình thường trở lại nhưng thế hệ (generation) quan sát được của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy. Thao tác này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một phần cấp phát được giữ lại và một phê duyệt khởi động bảo toàn đang tồn tại.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, ID container và các thay đổi trong bản xem trước. Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ quan sát gốc (native) khác đi | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái lập lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu được giữ nguyên. |

Nếu quá trình khởi động cần một lượt xét duyệt riêng, hãy kiểm tra bằng lệnh `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào `omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại các container. Container bị thay thế hoặc owner, cấu hình hay ràng buộc ingress bị thay đổi sẽ chặn việc xác nhận. Cả hai bước đều không khởi động ứng dụng, không cấp phát container, không chọn release và không chạy migration.

### Tải lại module Lua gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập và có container gateway được bảo toàn, quản trị viên có thể xét duyệt và tải lại một tệp `lua/*.lua` hiện có (chế độ `0644`) đã thay đổi giữa hai commit Git 40 ký tự phân biệt mà không cần dừng ứng dụng hay thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, chỉ mục Git (Git index) và các tệp được gắn kết trực tiếp khớp với `--to`, xác thực bốn điểm gắn kết chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó chỉ đang chờ đối soát từ trình giám sát) cùng với `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại kiểm thử cấu hình OpenResty, ghi lại một biên nhận ý định riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`, chờ các worker thay thế dưới cùng tiến trình master, và chỉ gia hạn phê duyệt khởi động đã lưu khi `launch` là `renew`. Nếu xác nhận RPC bị mất trong lúc xác nhận, CLI sẽ thoát với mã khác 0 cùng `outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

Đối với một stack cục bộ đã bị vô hiệu hóa, hãy sử dụng `--retained-stop <uuid>` cùng với lần dừng `--keep-infrastructure` hiện tại đã hoàn tất (một lần dừng gateway nguội khi không có trình giám sát hạ tầng nào đang chạy sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng một `--review <digest>` tường minh, đồng thời ghi lại `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 viết thường. Hãy kiểm tra mọi ID container được giữ lại, thời gian khởi động và mã băm Lua. Giữ nguyên các commit và UUID dừng khi thêm `--review <digest>`. Cả bản xem trước và xác nhận đều báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, bản sao lưu hay di chuyển cơ sở dữ liệu.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với một release được giữ lại, hãy kiểm tra quá trình khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được xét duyệt, hãy dùng digest trả về cho đúng lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn kiểm tra lại điều kiện tiếp nhận release và bằng chứng hạ tầng gốc. Nó bỏ qua bước cấp phát, thiết lập, migration, tải lên tệp tĩnh và cấp phát môi trường; bất kỳ sai lệch nào cũng sẽ từ chối khởi động. Thay đổi về runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực digest trước đó, đòi hỏi một lượt xét duyệt mới.

`stack stop --keep-infrastructure` lựa chọn bền vững chính sách bảo toàn. Một lần khởi động thông thường hoặc tự động khởi động không thể âm thầm thay thế nó bằng thao tác đối soát (reconciliation). Tùy chọn `--infrastructure reconcile` tường minh là một tác vụ cấp phát, thiết lập và migration được xét duyệt riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng hiển thị trong mục **Stacks → Diagnose** trên Console. Đầu ra JSON bao gồm `checkedAt`, `durationMs`, `status`, `checks` có cấu trúc và phạm vi `deferred` tường minh. Mã thoát `0` có nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo kế hoạch tạo mới/tải xuống; `1` có nghĩa là đã phát hiện yếu tố gây chặn; `2` có nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Kiểm tra điều kiện tiên quyết thành công không chứng nhận cho quá trình migration cơ sở dữ liệu hay khởi động ứng dụng. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, tình trạng hoạt động (health), tính khả dụng của image và named volume, bind mount và xung đột cổng trên host. Các kiểm tra máy chủ đích từ xa vẫn được đánh dấu tường minh là chưa đầy đủ; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình mà daemon đang nạp; hãy tải lại daemon sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển stack đã dừng sang node đã được xét duyệt {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy dựng đã đạt chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình host công khai và digest của unit cho release và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình host đã được xét duyệt bằng ticket của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã phát hành đối chiếu với một ví bằng dấu vân tay có salt (salted fingerprints) đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Xét duyệt release và máy nhận của một stack đã dừng. Việc truyền digest trả về cho `--review` sẽ ghi nhận vị trí đặt (placement) đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định placement xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời release](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` kiểm soát việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra trạng thái đăng ký của ứng dụng, `omnitron watch suspend <app>` để tạm giữ theo dõi trong khi tiến trình vẫn chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi sau này.

Các lệnh này nhận tham số `[app]`. Khi không chỉ định ứng dụng, chúng sẽ tác động lên **tất cả** các ứng dụng đang được quản lý.

`start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản và từ chối `--json` cùng `OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Hãy dùng `omnitron list --json` để quan sát trạng thái ứng dụng kết quả dưới dạng có cấu trúc.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động một ứng dụng theo tên thông qua daemon đang chạy. Thao tác khởi động trên toàn bộ fleet cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng được chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động |
| `omnitron reload [app]` | Tải lại một ứng dụng có giám sát theo tên, từng tiến trình con một. Các ứng dụng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại sẽ kích hoạt khởi động lại toàn bộ. |

Hãy dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng đã tồn tại sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Nếu hai stack dùng chung một tên ngắn, người vận hành phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, thao tác start và restart sẽ chấp nhận khai báo từ dự án và stack tương ứng. Nếu một lệnh start theo tên không thể kết nối tới daemon, lệnh sẽ thoát với lỗi. Việc khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động đến mọi ứng dụng đang được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau thông báo daemon không khả dụng hoặc kết nối bị ngắt thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Một lệnh `stop` theo tên chỉ kiểm soát nhóm tiến trình hiện tại; nó **không** lưu bền vững việc loại trừ ứng dụng khỏi một stack đang bật. Một lần khởi động stack sau đó hoặc quá trình khôi phục khi khởi động hệ thống vẫn có thể khởi động lại ứng dụng đó. Đừng xem biên nhận dừng thành công như một sự bảo đảm rằng cổng mạng hoặc danh tính workload sẽ tiếp tục khả dụng cho tiến trình thay thế. `stack stop` ghi nhận chủ đích bền vững cho **toàn bộ stack**; nó không thể thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng cấp vẫn hoạt động. [Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp rào chắn ở tầng thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp bảo đảm đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Một dòng cho mỗi ứng dụng, sau đó một dòng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình ecosystem đã phân giải |
| `omnitron init [--force]` | Ghi cấu hình khởi tạo mẫu vào thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc dùng `--force` tường minh. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi cấu hình ứng dụng và stack trống để phục vụ việc đăng ký. |

Việc hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Thao tác thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [mẫu khởi tạo dự án](./projects.md#choose-a-project) mới. Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Đọc các dòng con của `omnitron list`.** Mỗi dòng thụt lề là một mục trong topology tiến trình của ứng dụng, và hai cột của nó truyền tải thông tin mà một con số đơn lẻ không thể thể hiện hết.

Một mục pool — mục khai báo `instances > 1` — chạy nhiều tiến trình và dòng đó chỉ in ra một trong các PID của chúng, vì vậy nó cũng in số lượng worker đang chạy thực tế: `transform (worker) ×2`. Khi số lượng đó bị lệch so với khai báo trong topology, nó sẽ hiển thị dạng `×1/2` màu vàng; `doctor` cũng báo cáo sự sai lệch này như một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của dòng đó. Supervisor lưu bộ đếm số lần khởi động lại cho từng tiến trình con, và một pool không phải là một tiến trình con của supervisor, nên với dòng của pool, câu trả lời chính xác là nó không được theo dõi. Nếu hiện `0` thì "chưa từng khởi động lại" và "không được đếm" sẽ trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có PID được in trên dòng đó — không phải của toàn ứng dụng. Một tiến trình con mới khởi động lại một giờ trước thuộc một ứng dụng đã chạy một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn như màn hình Console **System**. Một node được chỉ định tên sẽ được truy vấn qua mạng lưới mesh đã xác thực. Kết quả JSON bao gồm đích truy vấn, thời gian thu thập, mức độ đầy đủ và toàn bộ snapshot. Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết kết quả đọc không khả dụng, bị cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. Kết quả JSON vẫn chứa mọi phép đo thành công.

Lệnh khởi động stack cũng xuất kết quả của nó ở dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ liệt kê các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Lỗi hết thời gian truyền tải sẽ khiến kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết quy trình chuẩn bị, khôi phục sau sự cố sập, phạm vi hệ thống và các ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log theo thời gian thực. Bỏ qua `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tiếp các mục log mới |
| `-n, --lines <N>` | Hiển thị N mục cuối cùng (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc một mức do ứng dụng tự định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy trên nội dung thông điệp |
| `--file` | Đọc từ các tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ quay về đọc tệp cục bộ |

Dùng handle ứng dụng đầy đủ cho việc chẩn đoán trên môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file` loại trừ lẫn nhau. Bỏ qua `--node` để truy vấn trên máy cục bộ. Đầu ra JSON ghi lại nguồn và node; kết quả rỗng không đồng nghĩa với việc không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trực tiếp trạng thái, CPU, bộ nhớ RSS và số lần khởi động lại của từng tiến trình. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo tình trạng tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`. Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát với mã khác 0 khi trạng thái tổng thể bị suy giảm hoặc không khỏe mạnh.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Bản chụp nhanh tình trạng CPU, bộ nhớ, độ trễ, các bộ đếm RPC hiện tại và xác nhận lưu trữ chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra các sự kiện chờ tổng hợp và bộ đếm bảng bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại chỉ số và log vận hành riêng biệt trên CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng của phần lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 chữ thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` trùng lặp và các đối số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn phần lịch sử đó của mọi ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm cả các bản sao đã đồng bộ. Các bản ghi kiểm toán, biên nhận đồng bộ, tệp log, bản sao lưu và cơ sở dữ liệu từ xa vẫn được giữ nguyên vẹn. Các mục đang nằm trong hàng đợi hoặc các mục mới có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên làm việc và phạm vi trong vòng hai phút. Các lỗi kiểm tra hợp lệ trước khi bắt đầu sẽ báo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI sẽ thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra bằng `--receipt <uuid>` với cùng phạm vi thay vì lặp lại thao tác đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra tình trạng sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng đã khai báo và khả năng khả dụng qua HTTP/TCP. Một tiến trình đang sống hoặc mã HTTP 200 không thể ghi đè một kiểm tra ứng dụng bị lỗi. Khi không có tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo dưới dạng có cấu trúc. Cả chế độ hiển thị cho người đọc và JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh; đầu ra JSON vẫn giữ nguyên từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua `OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp quản một fleet hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước của một process pool đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình là bắt buộc; các ứng dụng classic và tiến trình singleton không thể thay đổi kích thước. Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận giá trị từ 1 đến `maxInstances` đã cấu hình (hoặc kích thước đã khai báo khi không cấu hình mức tối đa). Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bỏ qua.

Thao tác này thay đổi thành phần tiến trình tại runtime cho đến khi khởi động lại. Nó không ghi lại cấu hình ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo, và cơ chế tự động mở rộng quy mô vẫn tiếp tục hoạt động. Kết quả trả về số lượng quan sát được của pool đã chọn. Đối với các agent, `omnitron --json scale <app> <count> --process <name>` trả về yêu cầu, kết quả quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian hoặc không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải quảng bá năng lực `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu mà không làm thay đổi ứng dụng. Việc chỉ cập nhật backend sẽ không bổ sung năng lực này cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Quét một lượt toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng nhận diện và câu lệnh để khắc phục.

Lệnh này đọc trực tiếp từ cơ sở dữ liệu thay vì qua daemon, vì một daemon bị thiếu schema vẫn trả lời các RPC bình thường.

**Những gì lệnh kiểm tra.** Mỗi `id` phát hiện đều bắt đầu bằng khu vực mà nó xuất phát, vì vậy bảng dưới đây chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Liệu daemon có phản hồi không, tốc độ ra sao, gần đây có khởi động lại không, và có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và các cổng mà chúng khai báo so với các cổng thực tế đang phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, trạng thái hoạt động (health), các cổng được publish và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và kích thước/độ phình bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của bản ghi cũ nhất và hướng dẫn xem trước với `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn đầu ra build, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Liệu console có đang được phục vụ không và proxy của nó có kết nối được tới daemon không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; sự lặp lại chiếm ưu thế khi không có một thông điệp đơn lẻ nào nổi bật; các dòng bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ chỉ số CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, được đọc từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào trả lời mà không cần thông tin xác thực, và liệu daemon có thể truy cập được từ bên ngoài host này hay không |
| `doctor` | Một bước kiểm tra tự gặp lỗi, để khoảng trống kiểm tra không bao giờ bị bỏ qua âm thầm |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra dạng máy đọc được (xem bên dưới) |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức độ nghiêm trọng `error`, nhờ đó lệnh hoạt động như một cổng kiểm tra trong CI.

**Ý nghĩa của "không tìm thấy vấn đề nào".** Một bước kiểm tra không thể chạy sẽ được báo cáo tách biệt với bước kiểm tra đã chạy và không phát hiện ra lỗi:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối sẽ kéo theo năm bước kiểm tra không chạy được, và một daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có mục đó, một khoảng trống kiểm tra âm thầm và một kết quả sạch sẽ in ra giống hệt nhau, dẫn người vận hành đi theo hai hướng trái ngược nhau.

Trong `--json`, sự phân biệt tương tự được thể hiện qua hai trường:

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

`ok` có nghĩa là "không tìm thấy gì"; `complete` có nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt được một bản cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, v.v. Một mục trong `skipped` sẽ nêu `id` mà bước kiểm tra đó đáng lẽ sẽ báo cáo, hoặc `prefix.*` nếu một bước kiểm tra báo cáo nhiều mã.

`project.config-unloadable` là mã nên biết trước khi bạn cần đến nó: daemon sẽ từ chối khởi động với một cấu hình không thể tải được, thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà một lệnh `omnitron up` thất bại trong thư mục của dự án đó sẽ báo cho bạn. Bước kiểm tra này đọc các tệp thay vì hỏi daemon, vì một daemon đang giữ cấu hình mà nó đã tải từ nhiều giờ trước không thể cho bạn biết tệp đó đã bị chỉnh sửa kể từ lúc ấy.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các dịch vụ được mở ra, phân tích chi tiết bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Hiển thị đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/dịch vụ |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị vào một token cùng bao đóng (closure) của nó |
| `--direction <ancestors|descendants|both>` | Hướng của bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các tham số được phân tích cú pháp dưới dạng JSON nếu chúng trông giống JSON, ngược lại được coi là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã được phân giải cho một ứng dụng (sau khi gộp cấu hình ghi đè ở cấp dự án, stack và từng ứng dụng) với các giá trị bí mật được che ẩn theo mặc định. Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị giá trị bí mật dưới dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một bản ghi trong nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng các [bước kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một máy chủ từ xa (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các máy chủ từ xa đã đăng ký |
| `omnitron remote status <alias>` | Kiểm tra các vai trò đang chạy, quan sát từ owner và các tiến trình ứng dụng |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên tất cả các máy chủ từ xa (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng hoạt động (health) trên toàn fleet |
| `omnitron fleet metrics` | Metrics được tổng hợp trên toàn fleet |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [triển khai và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [chuẩn bị staging và phát hành trên gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Quyền hạn được xác nhận, lý do, độ tươi của lease, epoch và các thao tác bị giới hạn theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong cấu hình daemon.

## Secret (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng nhập liệu ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Chỉ định nhập qua stdin cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã được giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (giá trị bị ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Khởi tạo hoặc xoay vòng một cách nguyên tử tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một JSON secret trong vault `{ "user", "password" }` cho [các kiểm tra sức khỏe JSON-RPC có giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới bộ điều khiển cục bộ đang hoạt động được chọn, thực hiện một lần đọc vault, kiểm tra tính hợp lệ của `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và các token thông tin xác thực ASCII in được (từ chối `"`, `#`, `\`, và `:` trong `user`), tuần tự hóa các tiến trình ghi đồng thời thông qua thư mục staging `.{name}.pending` có quyền `0700`, gọi `fsync` trên tệp và thư mục cha, rồi đổi tên `health.netrc` vào đúng vị trí một cách nguyên tử. Lệnh từ chối symlink, hardlink, tệp không được quản lý, sai quyền/UID hoặc kích thước > 4096 byte; một tiến trình ghi bị ngắt quãng sẽ để lại `.{name}.pending` chặn các lần đồng bộ mới cho đến khi người vận hành xác minh tiến trình đã thoát và dọn dẹp thư mục staging. Hãy mount thư mục cha ở chế độ chỉ đọc vào container thay vì bind trực tiếp tệp.

Daemon lưu một phong bì được mã hóa trong kho lưu trữ trạng thái SQLite của nó; tệp `~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu cũ. Một daemon đang chạy nắm quyền ghi vào vault. Một yêu cầu ghi RPC bị từ chối không bao giờ quay về việc sửa đổi các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị trên terminal, hoặc truyền vào từ một nguồn an toàn qua stdin. Đầu vào giới hạn ở 64 KiB; một ký tự xuống dòng LF hoặc CRLF ở cuối sẽ bị loại bỏ. Đầu vào rỗng và việc xung đột giữa nguồn tham số vị trí với `--stdin` đều bị từ chối. Giá trị truyền qua tham số vị trí vẫn tương thích nhưng sẽ phát ra cảnh báo vì lịch sử shell và đối số tiến trình có thể làm lộ chúng. `secret get` cố ý in ra giá trị; chỉ sử dụng khi bạn thực sự cần đầu ra đó.

Giữ các tham chiếu trong cấu hình dự án, ví dụ `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn ứng dụng nào được nhận giá trị. Không đưa thông tin xác thực vào tệp mã nguồn, bundle frontend hoặc đối số câu lệnh. Mã hóa khi lưu trữ không loại bỏ nhu cầu phải bảo vệ passphrase của vault, bản sao lưu trạng thái và tài khoản host.

Việc triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua kênh stdin SSH của Xec, thay vì nhúng thông tin xác thực vào đối số câu lệnh. Lease triển khai hiện có vẫn kiểm soát rào chắn cho các thao tác đó. Cấu hình node được ghi ra các tệp riêng tư (0600) để các ứng dụng có thể khởi động lại độc lập với bộ điều khiển; quản trị viên của host đó có thể đọc được tệp này. Đầu ra của migration sử dụng bộ che ẩn chẩn đoán chung, nhưng các ứng dụng vẫn phải tránh tự in ra các giá trị bí mật. Các migration thất bại hoặc bị ngắt quãng sẽ không tự động thử lại: hãy kiểm tra sổ cái (ledger) của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi hoặc một pipeline triển khai một bước đã đăng ký (được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem [Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một quy trình thay thế bản phát hành bất biến được rà soát nguyên bản:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Bạn cũng có thể triển khai hoặc hoàn tác (roll back) trực tiếp một bản phát hành đã build thông qua `omnitron stack start <project> <stack> --release <id>`. Việc quay về bản phát hành trước đó sử dụng cùng quy trình được rà soát với ID trước đó. Đối với stack cục bộ, xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` được giữ lại như các lệnh từ chối: chúng thoát với mã khác 0 mà không thay đổi ứng dụng vì đường dẫn theo từng ứng dụng trước đây của chúng không thể cài đặt phiên bản được yêu cầu cũng như không thể khôi phục artifact cũ hơn. Các mutation RPC tương ứng cũng từ chối trước khi thay đổi cơ sở dữ liệu hay tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không phát hành hay khởi chạy nó. Để build một bản phát hành kèm theo commit nguồn, manifest và các cổng kiểm tra, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của hidden-service Tor cho mọi container Tor trên máy này, hoặc thu hẹp phạm vi vào một `[project]` và `[stack]` cụ thể. Hỗ trợ `--json` toàn cục.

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
| `omnitron infra up` | Cấp phát và khởi động tất cả dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc quyền sở hữu của cấu hình độc lập hiện tại và giữ nguyên các volume của chúng. Tùy chọn cũ `--volumes` sẽ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra host này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát từ xa trên từng node của nó. [Đọc thông tin kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký cho một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã trạng thái thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Với `--stack`, rà soát (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng các ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`). Nếu không có `--stack` trên một ecosystem độc lập, chạy các script `pnpm run migrate` của workspace theo thứ tự phụ thuộc. Xem [Di trú cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng cách sử dụng các volume hiện có của chúng. |

Các thao tác thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo các stack có tên, hãy sử dụng vòng đời của dự án và stack để cấp phát hoặc xóa container. Một node đã ghi danh yêu cầu được tiếp nhận thông qua giao thức vòng đời cụm. Các thao tác container trực tiếp sẽ xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi xóa.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Xác thực định nghĩa JSON và đồ thị phụ thuộc của nó ở chế độ ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và phiên bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế phiên bản sửa đổi đã rà soát của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Lưu trữ bền vững một yêu cầu ổn định đã rà soát mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền xử lý và khởi chạy một yêu cầu đã chuẩn bị một lần |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục một checkpoint đã rà soát mà không chạy lại các công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối công việc mới |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc phiên bản sửa đổi hiện tại và gửi đi thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, số lần thử, trạng thái, đầu ra được lưu giữ và xác minh biên nhận shell tùy chọn |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu, không phải phép thay thế mã nguồn. Các lượt chạy thất bại, bị hủy và bị gián đoạn sẽ tạo ra mã thoát khác không cho lệnh kiểm tra trạng thái. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc mọi cơ sở dữ liệu của stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Chụp lại nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Chụp lại danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các bucket MinIO đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, mục tiêu và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lên lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo của chúng |
| `omnitron backup unschedule <target>` | Xóa một lịch sao lưu |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình một
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch đó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã nạp và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn chụp lại cơ sở dữ liệu đã chọn.

Hãy dùng project và stack tường minh cho các bản sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể định địa chỉ được. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại
project, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu chính xác
một mục tiêu cục bộ hợp lệ. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Thao tác tạo và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung
contract Netron `OmnitronBackups`; `createArtifactBackup` nhận vào
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo từng mục tiêu một cách độc lập, bao gồm cả các danh mục bucket chưa được
khai báo và các lỗi. Nó bao phủ các tài nguyên đã cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh mục bucket MinIO đến
từ trường `buckets` đã khai báo của stack. Thao tác chụp artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện trong
các tham số lệnh trên máy chủ. Một bản chụp chỉ được công bố sau khi quá trình truyền và xác thực
bản lưu trữ hoàn tất. Những thay đổi trong danh mục trong lúc sao chép, tên đối tượng không được hỗ trợ
và các tên xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn các byte hiện tại, chứ không bảo toàn lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hay thẻ. Một lượt `full` không phải là bản chụp nguyên tử xuyên suốt các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục ghi đè lên
các khóa đã lưu trữ, giữ nguyên các khóa khác và yêu cầu một bucket đã tồn tại. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích đến trước khi cho các tiến trình ghi chạy lại.

Các bản kết xuất cơ sở dữ liệu sử dụng một tệp tạm riêng tư và một hạn mức thời gian chung cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Hạn mức truyền cơ sở dữ liệu mặc định là
30 phút cho mỗi lần kết xuất hoặc khôi phục. Cấu hình nó trên từng daemon, như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Tệp đích
được tạo ở chế độ độc quyền; tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa được đồng bộ hóa trước khi việc công bố thành công được xác nhận. Nếu việc công bố
hoặc lập chỉ mục không thể xác nhận được, tệp đích hoàn chỉnh sẽ được giữ lại và lỗi sẽ
nêu rõ tên tệp cùng tình trạng chưa chắc chắn đó. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` cũ chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng một danh tính và siêu dữ liệu. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
việc xóa tệp thất bại sẽ giữ lại tệp nguồn để thử lại sau. Điều này bảo vệ chỉ mục;
nó không xác minh rằng bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, bản chụp chưa hoàn chỉnh và lượt chụp trống sẽ trả về mã thoát CLI
khác không. Các thao tác thay đổi khôi phục và lịch trình yêu cầu xác nhận thành công rõ ràng.
Các lệnh đọc phân biệt dữ liệu chẩn đoán bị thiếu với một chỉ mục trống và vẫn
hiển thị các stack chưa được bao phủ khi không có bản sao lưu hoặc lịch trình nào tồn tại. Một lượt chạy theo lịch
từng thất bại trước đó vẫn hiển thị như một cảnh báo trong truy vấn trạng thái vốn thành công.

`omnitron backup schedules` báo cáo hạn mức truyền cơ sở dữ liệu đang có hiệu lực bên cạnh
các lịch trình và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Hết hạn mức thời gian luôn là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ở lỗi SQL
đầu tiên. Cả lỗi SQL lẫn hết thời gian chờ đều không hoàn tác các câu lệnh đã áp dụng vào
đích đến: thao tác khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi theo cách khác.

Việc một client Docker cục bộ thoát ra không chứng minh được rằng lệnh bên trong container của nó đã
dừng. Pipeline báo cáo việc dọn dẹp chưa được giải quyết thay vì khẳng định đã kết thúc.
Hạn mức cơ sở dữ liệu áp dụng cho từng lần kết xuất hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền S3 và bản lưu trữ Tor có các giới hạn riêng. Ghi đè theo từng cơ sở dữ liệu và
việc xác minh kết thúc lệnh exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có từ Omnitron 0.4.13.** Các lệnh này công khai contract thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận như bộ điều khiển;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt thử sao lưu và khôi phục chưa hoàn tất. Khi truyền một UUID đầy đủ, lệnh
sẽ đọc lượt thử đó, bao gồm cả lịch sử kết thúc của nó. Việc kiểm tra là chỉ đọc.
Thao tác hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản revision
đã được kiểm tra. Một revision cũ sẽ thất bại mà không tự động lấy bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một tiến trình thực thi; nó không bao giờ lặp lại một lượt kết xuất hay khôi phục.
`cancel` yêu cầu bên sở hữu dừng lượt thử đó và chờ xác nhận trong thời gian giới hạn.
Một lượt đối soát thành công có thể trả về một bản sao lưu **failed**: điều đó có nghĩa là quá trình thực thi
đã được xác nhận dừng lại, chứ không phải một bản lưu trữ đã được tạo. Một kết quả chưa hoàn tất hoặc không xác định
sẽ trả về mã thoát khác không và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ
biên nhận trong lỗi JSON. Một lượt thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Không lệnh nào nâng cấp
một bản lưu trữ chưa hoàn chỉnh hay tự tạo ra một container ID khi việc tạo nó chưa được xác nhận.

Trong backend được build với `982499fb`, một lượt truyền cơ sở dữ liệu hết hạn mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là hạn mức thời gian
đã trôi qua và quá trình thực thi vẫn cần được đối soát. UUID của thao tác liên kết
biên nhận với chẩn đoán của daemon kèm pha truyền và số byte của bản lưu trữ.
Ở các bản build cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi của daemon
khi một biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét một bản sao lưu không xác định {#backup-unknown-review}

**Có từ Omnitron 0.4.13.** Khi quá trình đối soát của executor không thể xác định được
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và revision đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có bằng chứng hoàn tất
hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp tạm chưa được giải quyết
vẫn được giữ nguyên vẹn. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm quyền thao tác trên cơ sở dữ liệu, trong khi khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi quá trình đối soát gốc xác nhận lượt thực thi cũ đã dừng hoặc không còn tồn tại.
Bộ điều khiển từ chối việc xem xét trong khi vẫn đang sở hữu lượt thử hoặc đang chuẩn bị
chuyển giao runtime. `backup operations` tiếp tục hiển thị các lượt thử không xác định đã được xem xét.

Mã thoát bằng không chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
revision mới hơn. Thao tác hủy và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng của chúng.

Đối với một bộ điều khiển có phiên bản trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Nó yêu cầu tất cả các dịch vụ được quản lý phải được dừng thông qua vòng đời bình thường,
bên sở hữu đã ghi nhận phải tắt sạch sẽ cùng bằng chứng tiến trình gốc, và một runtime được chọn
có hỗ trợ xem xét sao lưu. Lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án hoàn nguyên trước khi dùng nhánh này; lệnh trực tuyến thông thường
không yêu cầu tắt hệ thống trên một bộ điều khiển có hỗ trợ.

Một khi bản xem xét đã được ghi lại, việc chọn runtime, thay thế backend và phục hồi sẽ
từ chối bất kỳ bộ điều khiển nào không thể bảo toàn lịch sử của nó và ràng buộc chặn khôi phục.
Việc hoàn nguyên phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
bên sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định chấp thuận đầu vào,
không phải là việc sửa chữa biên nhận thực thi bị thiếu.

Các lịch trình được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon ngừng hoạt động.
Quá trình chụp đang hoạt động, khôi phục và lưu giữ theo lịch sẽ chặn việc chuyển giao backend. Quá trình chuẩn bị
tạm dừng việc tiếp nhận lịch trình, và một lần chuyển giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu bền vững.

Omnitron 0.4.9 cũng cô lập các thao tác `OmnitronBackups.deleteBackup` tường minh.
Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Quá trình khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn hoạt động độc lập. Một thao tác xóa chỉ được xác nhận sau khi các tệp và
mục chỉ mục của nó đã bị xóa bỏ. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn giữ trạng thái dọn dẹp chưa hoàn tất.
Thao tác liệt kê không bao giờ âm thầm hoàn tất việc xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi số lượng bản sao của một deployment |

## Node (máy chủ hạ tầng) {#nodes-infrastructure-machines}

Đăng ký máy vật lý hoặc máy ảo để vận hành cụm máy và triển khai từ xa. Khác với `remote daemons` — node là các đích SSH có thể đang chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Các node đã đăng ký và trạng thái kết nối quan sát gần nhất. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH hiện có từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` để tự động hóa quản lý cụm máy. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, thẻ (tag) và trạng thái gần nhất. Trạng thái null nghĩa là controller chưa có dữ liệu quan sát nào. Lệnh này cũng hoạt động với các controller phiên bản cũ hơn.

Các công cụ trình duyệt và CLI diễn giải kết quả kiểm tra node thô có thể import `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` cùng các kiểu `OmnitronCheck` / `OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Thư viện này phân loại mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` để tình trạng hết thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hoặc `not-running`.

Đối với xác thực bằng khóa SSH, sổ đăng ký node lưu một tham chiếu tệp hoặc một khóa riêng tư đã mã hóa. Khi đọc hoặc chỉnh sửa node sẽ hiển thị **Keep stored key** đối với khóa nội tuyến. Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nội tuyến hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` ở chế độ chỉ đọc trừ khi truyền cờ `--restore`. Lệnh này đối chiếu các mẫu dữ liệu nguồn được giữ lại với PostgreSQL dựa trên dấu thời gian gốc, giá trị và các nhãn đã chuẩn hóa. Các mẫu trùng khớp sẽ được tái sử dụng; các mẫu bị thiếu sẽ được khôi phục thông qua giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng xác thực sau khi giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` có giá trị mặc định là `1` và nhận giá trị `1..2000`; mỗi trang chứa tối đa 256 mục và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các dòng nguồn chưa được giải quyết và một đối tượng `continuation`. Tiếp tục các giá trị `after`, `through` và `epoch` của đối tượng này bằng cách dùng `--after`, `--through` và `--epoch`. Sau khi xác nhận (acknowledgement) thất bại, hãy thử lại với cùng con trỏ đó. Việc lặp lại một lần sửa chữa đã hoàn tất sẽ không tạo ra mẫu dữ liệu mới.

Nguồn phải hỗ trợ giao thức đối soát. Một node phiên bản cũ không có mục nào chưa xác minh sẽ phản hồi như một thao tác không tác dụng (no-op). Đối với node phiên bản cũ bị thiếu hụt dữ liệu, hãy chuẩn bị một bản cập nhật tương thích hoặc một maintenance worker đã được kiểm duyệt; lệnh này không âm thầm thực thi mã qua SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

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

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị dấu nhắc nhập ẩn: nhấn **Enter** để gửi mật khẩu hoặc passphrase của khóa, và **Ctrl+C** để hủy mà không làm thay đổi node. Dữ liệu từ pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi các khoảng trắng được giữ nguyên. Đầu vào giới hạn ở mức 64 KiB. Bí mật không bao giờ được truyền dưới dạng tham số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Ở lệnh `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi `--ssh-auth` thay đổi phương thức đó một cách tường minh. Do vậy, một node hiện đang xác thực bằng khóa có thể nhận passphrase của khóa mà không cần phải lặp lại `--ssh-auth key`.

## Webapp (giao diện console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc quyền sở hữu của thực thể này |
| `omnitron webapp stop` | Dừng Console của thực thể này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, khởi động tạm thời nếu cần mà không thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho cả CLI và daemon. Thao tác khởi động sử dụng socket quản trị viên cục bộ của daemon đang phục vụ cùng các cổng và chính sách công bố đã cấu hình của nó. Các thao tác kiểm tra trạng thái và dừng kiểm tra Docker độc lập, nên một backend gặp lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đã kiểm duyệt đang hoạt động sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt đến trạng thái kết thúc. Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ toàn cục `--json`. Đầu ra của lệnh build bao gồm `distPath` và `durationMs`; đầu ra từ tiến trình con của trình build cũng được ghi nhận. Thao tác khởi động báo cáo các giá trị quan sát được gồm `running`, `healthy`, `port`, `url` và `autoStart`; thao tác dừng báo cáo `stopped` và `autoStart`. Giá trị `autoStart` là null nghĩa là không có cấu hình daemon đã lưu nào tồn tại để cập nhật. Thao tác mở chờ trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened` cùng thông tin xem lệnh có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: daemon không hiện diện), `"unknown"` (thao tác container thất bại và có thể đã gây ra các thay đổi một phần) và `"applied"` (hành động với Console đã hoàn tất, nhưng một bước tiếp theo — chẳng hạn như mở trình duyệt hệ thống — đã thất bại). Kết quả applied không phải là một thao tác hoàn tác (rollback). Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Tình trạng sức khỏe và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, cổng kiểm soát thất bại hoặc tác nhân chặn) |
| `2`  | Không thể kết nối daemon, `JSON_OUTPUT_UNSUPPORTED`, không khớp checksum của `migrate verify`, hoặc bằng chứng `stack diagnose` / `release status` chưa đầy đủ |
| `3`  | Xác thực phân quyền thất bại |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, bộ mã này đủ để điều phối bất kỳ pipeline CI hoặc agent nào.

## Mẹo sử dụng {#tips}

- **`omnitron --json status | jq ...`** — đưa qua jq cho mọi kiểm tra có thể lập trình bằng script.
- **`omnitron logs my-app -f --grep error`** — thu hẹp luồng theo dõi theo một mẫu cụ thể đang phát sinh nhiều.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong dấu ngoặc kép cho tham số này.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy giúp tránh vô tình khởi động trùng lặp.
- **`omnitron --json`** trong luồng công việc của agent — tuyệt đối không phân tích cú pháp đầu ra có định dạng giao diện; đầu ra đó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và runtime. Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực, truyền tải kho artifact và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối tới node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất của chúng. `--json` mang theo cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ, bao gồm trường hợp danh tính bản phát hành hiện tại chưa được báo cáo; không được coi đây là trạng thái "chưa có gì được triển khai". `release list` và `show` mô tả các artifact của controller và lịch sử kiểm toán, không khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra chỉ đọc tường minh đối với các gói lưu trữ được giữ lại, bootstrap và bản build framework được báo cáo của từng stack. Thao tác này không khởi động lại ứng dụng hay làm thay đổi bằng chứng khởi chạy của chúng. Mã băm SHA-256 và số byte của gói lưu trữ giúp nhận diện mọi bản phát hành trùng khớp trong danh mục; các chỉnh sửa, kết quả khớp mơ hồ và backend node không khả dụng vẫn được hiển thị rõ ràng. Đầu ra JSON lưu các kết quả này trong `installed`, tách biệt khỏi các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán. Một bootstrap trùng khớp chỉ là bước kiểm tra một phần, không phải bằng chứng cho toàn bộ mã nguồn đã cài đặt hoặc đã nạp. Thao tác này khả dụng cho người dùng có quyền xem và bị giới hạn theo các ngưỡng về node, gói lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` kiểm tra tài khoản đó. `--remove` yêu cầu ID tài khoản. Dự án cung cấp mô hình vai trò và phần triển khai công cụ tương ứng. |
| `omnitron stack maintenance <project> <stack> [action]` | Đọc khóa bảo trì gateway theo mặc định. `on --minutes 15` thiết lập khóa có giới hạn thời gian; `off` giải phóng khóa đó. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã đóng gói kín dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến hiện có. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và digest. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định. `--stage` phân phối các bản build trong danh mục khớp với cấu hình. `--apply` gửi kế hoạch sau khi mọi node đều đạt thẩm định. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu mang tính lũy đẳng. |
| `omnitron fleet rollout apply <id>` | Bắt đầu bản cập nhật backend được quản lý đã xem xét theo đúng thứ tự trong kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi quá trình. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra một kết quả chưa chắc chắn đối chiếu với bằng chứng hiện tại trên node (dùng `--superseded-by` khi đối soát với một commit đã đóng gói kín mới hơn). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Duy trì các pool tài nguyên tĩnh bất biến xuyên suốt các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Các pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình custodian qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các binding hạ tầng kế thừa. Xem [Các binding hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter thuê bao cục bộ tới không gian làm việc dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Working tree chưa sạch yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một secret trong vault mà không in giá trị ra màn hình. `--bytes` chấp nhận 16–1024, mặc định 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép một giá trị giữa các khóa trong vault mà không in giá trị đó ra màn hình. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo một cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên host từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi trên control plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục sang trang tiếp theo với `--before-id <entry-id>`; không kết hợp cả hai tùy chọn con trỏ cùng lúc. `--limit` chấp nhận 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
kiểm kê, `--leftovers rehearse` xem trước thao tác xóa trong các transaction được rollback,
và `--leftovers apply` yêu cầu thực hiện xóa và commit. Hãy kiểm tra kết quả kiểm kê và
chính sách dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch của fleet hiển thị `backupOperations` của từng đích. CLI và Console
hiển thị ID, bản sửa đổi và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ
đã hoàn tất vẫn tiếp tục khả dụng. Một lượt chạy đã kết thúc không cần hủy bỏ; các lượt chạy
đang hoạt động mới hoặc đã thay đổi đòi hỏi một lượt xem xét mới. Cơ chế rollback tự động không
mang quyền hủy các bản sao lưu đã bắt đầu sau thời điểm lập kế hoạch.

## Khôi phục fleet và ingress của host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá trình
kích hoạt một bundle từ biên nhận của nó. Hãy dùng biên nhận do thao tác tương ứng
tạo ra; khôi phục không phải là một bản phát hành mới hay một lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc sở hữu của host một cách độc lập với các stack
ứng dụng. Các thao tác điều khiển bằng manifest sử dụng `expectedGeneration` cho các kiểm tra
compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè lên trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy bất biến một lần trên host
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và đang quan sát, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận ở chế độ chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — phát hành symlink nguyên tử + xác nhận loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — gỡ bỏ một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — rollback một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — rollback một lần chuyển giao origin kế thừa sequence-1 ban đầu trước khi một tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát một nhật ký phát hành hoặc tiếp quản bị gián đoạn

Xem [Ingress công khai thuộc sở hữu của host](./infrastructure.md#host-owned-public-ingress) để biết schema của manifest và các điều kiện tiên quyết khi tiếp quản.

Đối với cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và
các cổng đã đặt trước của chủ sở hữu, đồng thời sử dụng `[{ "path": "/", "deny": 503 }]` cho các location của từng route.
Hãy xác thực và áp dụng trước khi thay đổi các dịch vụ hoặc static mount của nó. HTTPS sẽ trả về
`503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên
route của họ. Giữ lại generation trước đó và bản sửa đổi chủ sở hữu bảo trì cho lệnh
`infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng nội bộ vượt qua.
Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì
được duy trì qua các lần khởi động lại daemon cho tới khi có một lệnh phát hành hoặc khôi phục tường minh.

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
| `omnitron access sign-owner-recovery <manifest>` | Ký yêu cầu đăng ký đã xem xét trên host ủy quyền ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, kèm con trỏ tiếp tục |
| `omnitron access create` | Tạo một tài khoản với mật khẩu đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò kiểu compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay của một host |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của caller hiện tại |
| `omnitron terminal close` | Đóng một terminal đang sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng một `--version` đã quan sát. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp nén hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON từ lệnh dừng/trạng thái stack bao gồm một `stopOperation` bền vững kèm xác nhận theo từng node.
Một phản hồi bị mất được coi là chưa xác nhận, và CLI sẽ thoát với mã lỗi cho đến khi mọi node bắt buộc
đều xác nhận đã dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops)
để biết về cơ chế thử lại, các binding phân bổ hiện có và các điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — nhiệm vụ của từng thành phần
- [Daemon](./daemon.md) — những gì `up` / `down` thực sự thực hiện
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi
  lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
